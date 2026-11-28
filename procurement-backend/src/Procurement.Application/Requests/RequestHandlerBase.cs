using Procurement.Application.Abstractions;
using Procurement.Application.Common;
using Procurement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Procurement.Application.Requests;

public abstract class RequestHandlerBase(
    IApplicationDbContext db,
    ICurrentUser currentUser,
    IPermissionChecker permissions,
    TimeProvider timeProvider)
{
    protected readonly IApplicationDbContext Db = db;
    protected readonly ICurrentUser CurrentUser = currentUser;
    protected readonly IPermissionChecker Permissions = permissions;
    protected readonly TimeProvider Time = timeProvider;

    protected Guid UserId => CurrentUser.UserId
        ?? throw new ForbiddenAccessException("Пользователь не аутентифицирован.");

    protected DateTime NowUtc => Time.GetUtcNow().UtcDateTime;

    protected async Task<PurchaseRequest> LoadRequestAsync(Guid requestId, CancellationToken cancellationToken)
    {
        var request = await Db.PurchaseRequests
            .Include(r => r.Items)
            .Include(r => r.Comments)
            .FirstOrDefaultAsync(r => r.Id == requestId, cancellationToken);

        return request ?? throw new NotFoundException("Заявка", requestId);
    }

    protected void PersistHistory(PurchaseRequest request)
    {
        foreach (var domainEvent in request.DomainEvents)
            Db.RequestEvents.Add(RequestEventMapper.Map(domainEvent));

        request.ClearDomainEvents();
    }

    protected async Task EnsurePermissionAsync(string permission, CancellationToken cancellationToken)
    {
        var set = await Permissions.GetPermissionsAsync(UserId, cancellationToken);
        if (!Permissions.Has(set, permission))
            throw new ForbiddenAccessException($"Требуется разрешение {permission}.");
    }
}
