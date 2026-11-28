using Perms = Procurement.Application.Common.Permissions;
using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Application.Common;
using Procurement.Application.Dto;
using Procurement.Domain.Enums;

namespace Procurement.Application.Requests;

public record GetMyRequestsQuery(RequestFilter Filter)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task<PagedResult<RequestSummaryDto>> Handle(GetMyRequestsQuery query, CancellationToken cancellationToken)
        {
            var source = Db.PurchaseRequests
                .AsNoTracking()
                .Where(r => r.CreatedById == UserId);

            return await source.ProjectAsync(query.Filter, cancellationToken, deps.UserDirectory);
        }
    }
}

public record GetQueueQuery(RequestFilter Filter)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task<PagedResult<RequestSummaryDto>> Handle(GetQueueQuery query, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.RequestsViewAll, cancellationToken);

            var source = Db.PurchaseRequests.AsNoTracking();
            return await source.ProjectAsync(query.Filter, cancellationToken, deps.UserDirectory);
        }
    }
}

public record GetRequestByIdQuery(Guid RequestId)
{
    public class Handler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task<RequestDetailDto> Handle(GetRequestByIdQuery query, CancellationToken cancellationToken)
        {
            var request = await Db.PurchaseRequests
                .AsNoTracking()
                .Include(r => r.Items)
                .Include(r => r.Comments)
                .Include(r => r.Attachments)
                .FirstOrDefaultAsync(r => r.Id == query.RequestId, cancellationToken)
                ?? throw new NotFoundException("Заявка", query.RequestId);

            var set = await this.Permissions.GetPermissionsAsync(UserId, cancellationToken);
            var canViewAll = set.Contains(Perms.RequestsViewAll);
            if (!canViewAll && request.CreatedById != UserId && request.AssignedBuyerId != UserId)
                throw new ForbiddenAccessException("Нет доступа к этой заявке.");

            var events = await Db.RequestEvents
                .AsNoTracking()
                .Where(e => e.RequestId == query.RequestId)
                .OrderBy(e => e.CreatedAtUtc)
                .Select(e => new HistoryEventDto(e.Id, e.ItemId, e.UserId, e.EventType.ToString(), e.Payload, e.CreatedAtUtc))
                .ToListAsync(cancellationToken);

            var nameIds = new List<Guid> { request.CreatedById };
            if (request.AssignedBuyerId is { } buyerId)
                nameIds.Add(buyerId);
            var names = await deps.UserDirectory.GetNamesAsync(nameIds, cancellationToken);

            return new RequestDetailDto(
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
                request.ApprovedById,
                request.ApprovedAtUtc,
                request.CancellationReason,
                request.Items.Select(i => new ItemDto(
                    i.Id, i.Name, i.Code, i.Url, i.Quantity, i.Unit, i.Status.ToString(),
                    i.Supplier, i.SupplierOrderNo, i.OrderedById, i.OrderedAtUtc,
                    i.ExpectedDeliveryDate, i.DeliveredAtUtc, i.Note)).ToList(),
                request.Comments
                    .OrderBy(c => c.CreatedAtUtc)
                    .Select(c => new CommentDto(c.Id, c.ItemId, c.AuthorId, c.Text, c.CreatedAtUtc, c.EditedAtUtc)).ToList(),
                events,
                names.GetValueOrDefault(request.CreatedById),
                request.AssignedBuyerId is { } buyer ? names.GetValueOrDefault(buyer) : null);
        }
    }
}

internal static class RequestQueryExtensions
{
    public static async Task<PagedResult<RequestSummaryDto>> ProjectAsync(
        this IQueryable<Procurement.Domain.Entities.PurchaseRequest> source,
        RequestFilter filter,
        CancellationToken cancellationToken,
        IUserDirectory? userDirectory = null)
    {
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();
            source = source.Where(r => EF.Functions.Like(r.Title, $"%{search}%") || EF.Functions.Like(r.Number, $"%{search}%"));
        }

        if (!string.IsNullOrWhiteSpace(filter.Status)
            && Enum.TryParse<RequestStatus>(filter.Status, ignoreCase: true, out var status))
        {
            source = source.Where(r => r.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(filter.Priority)
            && Enum.TryParse<RequestPriority>(filter.Priority, ignoreCase: true, out var priority))
        {
            source = source.Where(r => r.Priority == priority);
        }

        if (filter.DepartmentId is not null)
            source = source.Where(r => r.DepartmentId == filter.DepartmentId);

        var total = await source.CountAsync(cancellationToken);

        var page = Math.Max(filter.Page, 1);
        var pageSize = Math.Clamp(filter.PageSize, 1, 200);

        var items = await source
            .OrderByDescending(r => r.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(r => new RequestSummaryDto(
                r.Id,
                r.Number,
                r.Title,
                r.Status.ToString(),
                r.Priority.ToString(),
                r.RequiredByDate,
                r.DepartmentId,
                r.CreatedById,
                r.CreatedAtUtc,
                r.AssignedBuyerId,
                r.Items.Count,
                r.Items.Count(i => i.Status != ItemStatus.Cancelled)))
            .ToListAsync(cancellationToken);

        if (userDirectory is not null)
        {
            var nameIds = items.Select(i => i.CreatedById)
                .Concat(items.Where(i => i.AssignedBuyerId is { }).Select(i => i.AssignedBuyerId!.Value))
                .ToList();
            var names = await userDirectory.GetNamesAsync(nameIds, cancellationToken);
            items = items
                .Select(i => i with
                {
                    CreatedByName = names.GetValueOrDefault(i.CreatedById),
                    AssignedBuyerName = i.AssignedBuyerId is { } b ? names.GetValueOrDefault(b) : null,
                })
                .ToList();
        }

        return new PagedResult<RequestSummaryDto>(items, total);
    }
}
