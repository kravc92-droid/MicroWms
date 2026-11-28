using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Procurement.Application.Abstractions;
using Procurement.Infrastructure.Identity;
using Procurement.Infrastructure.Persistence;

namespace Procurement.Infrastructure.Auth;

public class PermissionChecker(
    ProcurementDbContext db,
    UserManager<ApplicationUser> userManager,
    ILogger<PermissionChecker> logger) : IPermissionChecker
{
    public async Task<IReadOnlySet<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var roleIds = await (
                from userRole in db.UserRoles.AsNoTracking()
                where userRole.UserId == userId
                select userRole.RoleId)
            .ToListAsync(cancellationToken);

        var permissions = await db.RolePermissions
            .AsNoTracking()
            .Where(p => roleIds.Contains(p.RoleId))
            .Select(p => p.Permission)
            .ToListAsync(cancellationToken);

        return permissions.ToHashSet();
    }

    public bool Has(IReadOnlySet<string> permissions, string permission) => permissions.Contains(permission);

    public async Task<bool> HasAsync(Guid userId, string permission, CancellationToken cancellationToken = default)
    {
        var set = await GetPermissionsAsync(userId, cancellationToken);
        return set.Contains(permission);
    }
}
