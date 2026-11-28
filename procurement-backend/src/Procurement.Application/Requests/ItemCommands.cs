using Perms = Procurement.Application.Common.Permissions;
using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Application.Common;
using Procurement.Application.Dto;
using Procurement.Domain.Entities;
using Procurement.Domain.Enums;

namespace Procurement.Application.Requests;

public record ItemCommand(
    Guid RequestId,
    Guid ItemId,
    string? Supplier,
    string? SupplierOrderNo,
    DateOnly? ExpectedDeliveryDate,
    string? Reason)
{
    public class MarkOrderedHandler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(ItemCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.PurchasingMarkOrdered, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.MarkItemOrdered(
                command.ItemId,
                UserId,
                (command.Supplier ?? throw new ConflictException("Не указан поставщик.")).Trim(),
                command.SupplierOrderNo,
                command.ExpectedDeliveryDate,
                NowUtc);

            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }

    public class MarkDeliveredHandler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(ItemCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.PurchasingMarkDelivered, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.MarkItemDelivered(command.ItemId, UserId, NowUtc);
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }

    public class CancelHandler(RequestHandlerDeps deps) : RequestHandlerBase(deps.Db, deps.CurrentUser, deps.Permissions, deps.Time)
    {
        public async Task Handle(ItemCommand command, CancellationToken cancellationToken)
        {
            await EnsurePermissionAsync(Perms.PurchasingCancelItem, cancellationToken);

            var request = await LoadRequestAsync(command.RequestId, cancellationToken);
            request.CancelItem(command.ItemId, UserId, (command.Reason ?? string.Empty).Trim(), NowUtc);
            PersistHistory(request);
            await Db.SaveChangesAsync(cancellationToken);
        }
    }
}
