using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Infrastructure.Identity;
using Procurement.Infrastructure.Persistence;

namespace Procurement.Infrastructure.Auth;

public class UserDirectory(
    UserManager<ApplicationUser> userManager,
    RoleManager<ApplicationRole> roleManager,
    ProcurementDbContext db) : IUserDirectory
{
    public async Task<UserInfo?> FindByIdAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString());
        return user is null ? null : await ToUserInfoAsync(user);
    }

    public async Task<Guid?> GetDepartmentIdAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString());
        return user?.DepartmentId;
    }

    public async Task<IReadOnlyList<UserInfo>> ListAsync(CancellationToken cancellationToken = default)
    {
        var users = await userManager.Users.ToListAsync(cancellationToken);
        var result = new List<UserInfo>(users.Count);
        foreach (var user in users)
            result.Add(await ToUserInfoAsync(user));

        return result;
    }

    public async Task<IReadOnlyDictionary<Guid, string>> GetNamesAsync(
        IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default)
    {
        if (userIds.Count == 0)
            return new Dictionary<Guid, string>();

        var ids = userIds.Distinct().ToList();
        var users = await userManager.Users
            .Where(u => ids.Contains(u.Id))
            .Select(u => new { u.Id, u.DisplayName, u.UserName })
            .ToListAsync(cancellationToken);

        return users.ToDictionary(u => u.Id, u => u.DisplayName ?? u.UserName ?? u.Id.ToString());
    }

    public async Task<Guid> CreateAsync(
        string userName,
        string password,
        string displayName,
        string? email,
        Guid? departmentId,
        IReadOnlyCollection<string> roles,
        CancellationToken cancellationToken = default)
    {
        var user = new ApplicationUser
        {
            UserName = userName,
            Email = email,
            DisplayName = displayName,
            DepartmentId = departmentId,
        };

        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join("; ", result.Errors.Select(e => e.Description)));

        result = await userManager.AddToRolesAsync(user, roles);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join("; ", result.Errors.Select(e => e.Description)));

        return user.Id;
    }

    public async Task SetRolesAsync(Guid userId, IReadOnlyCollection<string> roles, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString())
            ?? throw new InvalidOperationException("Пользователь не найден.");

        var currentRoles = await userManager.GetRolesAsync(user);
        await userManager.RemoveFromRolesAsync(user, currentRoles.Except(roles));
        await userManager.AddToRolesAsync(user, roles.Except(currentRoles));
    }

    public async Task SetPasswordAsync(Guid userId, string password, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString())
            ?? throw new InvalidOperationException("Пользователь не найден.");

        var token = await userManager.GeneratePasswordResetTokenAsync(user);
        var result = await userManager.ResetPasswordAsync(user, token, password);
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join("; ", result.Errors.Select(e => e.Description)));
    }

    public async Task SetDepartmentAsync(Guid userId, Guid? departmentId, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString())
            ?? throw new InvalidOperationException("Пользователь не найден.");

        user.DepartmentId = departmentId;
        await userManager.UpdateAsync(user);
    }

    public async Task<IReadOnlyList<string>> ListRoleNamesAsync(CancellationToken cancellationToken = default)
        => await roleManager.Roles.Select(r => r.Name!).ToListAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<string, IReadOnlyList<string>>> GetRolePermissionsAsync(CancellationToken cancellationToken = default)
    {
        var grouped = await db.RolePermissions
            .AsNoTracking()
            .GroupBy(p => p.RoleId)
            .ToListAsync(cancellationToken);

        var roleNames = await roleManager.Roles.ToDictionaryAsync(r => r.Id, r => r.Name!, cancellationToken);

        return grouped.ToDictionary(
            g => roleNames.GetValueOrDefault(g.Key, g.Key.ToString()),
            g => (IReadOnlyList<string>)g.Select(p => p.Permission).ToList());
    }

    public async Task SetRolePermissionsAsync(string roleName, IReadOnlyCollection<string> permissions, CancellationToken cancellationToken = default)
    {
        var role = await roleManager.FindByNameAsync(roleName)
            ?? throw new InvalidOperationException($"Роль {roleName} не найдена.");

        var existing = await db.RolePermissions.Where(p => p.RoleId == role.Id).ToListAsync(cancellationToken);
        db.RolePermissions.RemoveRange(existing);

        foreach (var permission in permissions.Distinct())
            db.RolePermissions.Add(new RolePermission { RoleId = role.Id, Permission = permission });

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<string>> GetPermissionsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await userManager.FindByIdAsync(userId.ToString())
            ?? throw new InvalidOperationException("Пользователь не найден.");

        var roles = await userManager.GetRolesAsync(user);

        var roleIds = await roleManager.Roles
            .Where(r => roles.Contains(r.Name!))
            .Select(r => r.Id)
            .ToListAsync(cancellationToken);

        return await db.RolePermissions
            .Where(p => roleIds.Contains(p.RoleId))
            .Select(p => p.Permission)
            .ToListAsync(cancellationToken);
    }

    private async Task<UserInfo> ToUserInfoAsync(ApplicationUser user)
    {
        var roles = await userManager.GetRolesAsync(user);
        return new UserInfo(user.Id, user.UserName!, user.DisplayName, user.Email, user.DepartmentId, roles.ToList());
    }
}
