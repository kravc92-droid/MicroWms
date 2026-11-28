using Perms = Procurement.Application.Common.Permissions;
using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Application.Common;
using Procurement.Application.Dto;
using Procurement.Domain.Entities;
using Procurement.Domain.Enums;

namespace Procurement.Application.Requests;

public record CreateRequestCommand(
    string Title,
    string Priority,
    DateOnly RequiredByDate,
    Guid? DepartmentId,
    IReadOnlyList<ItemInput> Items)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task<RequestSummaryDto> Handle(CreateRequestCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.RequestsCreate, cancellationToken);

            var departmentId = command.DepartmentId
                ?? await deps.UserDirectory.GetDepartmentIdAsync(UserId, cancellationToken)
                ?? throw new ConflictException("Не указано подразделение, и у пользователя оно не задано.");

            var priority = command.Priority.ParsePriority();
            var number = await deps.NumberGenerator.GenerateNextAsync(NowUtc, cancellationToken);

            var request = PurchaseRequest.Create(
                number,
                command.Title.Trim(),
                priority,
                command.RequiredByDate,
                departmentId,
                UserId,
                NowUtc,
                command.Items.Select(i => (i.Name.Trim(), i.Code, i.Url, i.Quantity, i.Unit.Trim(), i.Note)).ToList());

            Db.PurchaseRequests.Add(request);
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);

            return request.ToSummary();
        }
    }
}

public record UpdateRequestCommand(
    Guid RequestId,
    string Title,
    string Priority,
    DateOnly RequiredByDate,
    IReadOnlyList<ItemInput>? Items)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(UpdateRequestCommand command, CancellationToken cancellationToken)
        {
            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            await EnsureCanEditAsync(request, cancellationToken);

            request.UpdateDetails(
                command.Title.Trim(),
                command.Priority.ParsePriority(),
                command.RequiredByDate,
                UserId,
                NowUtc,
                command.Items?.Select(i => (i.Name.Trim(), i.Code, i.Url, i.Quantity, i.Unit.Trim(), i.Note)).ToList());

            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }

        private async Task EnsureCanEditAsync(PurchaseRequest request, CancellationToken cancellationToken)
        {
            var set = await this.Permissions.GetPermissionsAsync(UserId, cancellationToken);
            var editAll = set.Contains(Perms.RequestsEditAll);
            var editOwn = set.Contains(Perms.RequestsEditOwn) && request.CreatedById == UserId;

            if (!editAll && !editOwn)
                throw new ForbiddenAccessException("Редактировать чужую заявку нельзя.");
        }
    }
}

public record SubmitRequestCommand(Guid RequestId)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(SubmitRequestCommand command, CancellationToken cancellationToken)
        {
            var request = await LoadRequestAsync(command.RequestId, cancellationToken);

            if (request.CreatedById != UserId)
            {
                var set = await this.Permissions.GetPermissionsAsync(UserId, cancellationToken);
                if (!set.Contains(Perms.RequestsEditAll))
                    throw new ForbiddenAccessException("Отправить заявку может только её автор.");
            }

            request.Submit(UserId, NowUtc, deps.ApprovalRequired);
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}

public record CancelRequestCommand(Guid RequestId, string Reason)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(CancelRequestCommand command, CancellationToken cancellationToken)
        {
            var request = await LoadRequestAsync(command.RequestId, cancellationToken);

            var set = await this.Permissions.GetPermissionsAsync(UserId, cancellationToken);
            var cancelAll = set.Contains(Perms.RequestsCancelAll);
            var cancelOwn = set.Contains(Perms.RequestsCancelOwn) && request.CreatedById == UserId;

            if (!cancelAll && !cancelOwn)
                throw new ForbiddenAccessException("Отменить чужую заявку нельзя.");

            request.Cancel(UserId, NowUtc, command.Reason.Trim());
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}

public record TakeInWorkCommand(Guid RequestId)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(TakeInWorkCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.PurchasingTake, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.TakeInWork(UserId, NowUtc);
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}

public record ApproveRequestCommand(Guid RequestId)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(ApproveRequestCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.ApprovalsDecide, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.Approve(UserId, NowUtc);
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}

public record RejectRequestCommand(Guid RequestId, string Reason)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(RejectRequestCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.ApprovalsDecide, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.Reject(UserId, NowUtc, command.Reason.Trim());
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}

internal static class RequestCommandExtensions
{
    public static RequestPriority ParsePriority(this string? priority) =>
        Enum.TryParse<RequestPriority>(priority, ignoreCase: true, out var parsed)
            ? parsed
            : throw new ConflictException($"Неизвестный приоритет: {priority}.");

    public static RequestSummaryDto ToSummary(this PurchaseRequest request) => new(
        request.Id,
        request.Number,
        request.Title,
        request.Status.ToString(),
        request.Priority.ToString(),
        request.RequiredByDate,
        request.DepartmentId,
        request.CreatedById,
        request.CreatedAtUtc,
        request.AssignedBuyerId,
        request.Items.Count,
        request.Items.Count(i => i.Status != ItemStatus.Cancelled));
}
