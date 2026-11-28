using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Procurement.Application.Common;
using Procurement.Domain.Entities;
using Procurement.Infrastructure.Identity;
using Procurement.Infrastructure.Persistence;

namespace Procurement.Infrastructure;

public class DbInitializer(
    ProcurementDbContext db,
    UserManager<ApplicationUser> userManager,
    RoleManager<ApplicationRole> roleManager,
    IConfiguration configuration,
    ILogger<DbInitializer> logger)
{
    public async Task InitializeAsync(CancellationToken cancellationToken = default)
    {
        await db.Database.MigrateAsync(cancellationToken);
        await SeedRolesAndPermissionsAsync(cancellationToken);
        await SeedAdminAsync(cancellationToken);
        await SeedDepartmentsAsync(cancellationToken);
    }

    private async Task SeedRolesAndPermissionsAsync(CancellationToken cancellationToken)
    {
        foreach (var roleName in Permissions.BuiltInRoles.DefaultPermissions.Keys)
            if (!await roleManager.RoleExistsAsync(roleName))
                await roleManager.CreateAsync(new ApplicationRole(roleName));

        foreach (var (roleName, defaultPermissions) in Permissions.BuiltInRoles.DefaultPermissions)
        {
            var role = await roleManager.FindByNameAsync(roleName);
            if (role is null)
                continue;

            var existing = await db.RolePermissions
                .Where(p => p.RoleId == role.Id)
                .Select(p => p.Permission)
                .ToListAsync(cancellationToken);

            foreach (var permission in defaultPermissions.Where(p => !existing.Contains(p)))
                db.RolePermissions.Add(new RolePermission { RoleId = role.Id, Permission = permission });
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task SeedAdminAsync(CancellationToken cancellationToken)
    {
        var section = configuration.GetSection("Seed");
        var userName = section["AdminUserName"] ?? "admin";
        var password = section["AdminPassword"];
        var displayName = section["AdminDisplayName"] ?? "Администратор";

        if (await userManager.FindByNameAsync(userName) is not null)
            return;

        if (string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Администратор не создан: не задан пароль в конфигурации (Seed:AdminPassword).");
            return;
        }

        var admin = new ApplicationUser { UserName = userName, DisplayName = displayName };
        var result = await userManager.CreateAsync(admin, password);
        if (!result.Succeeded)
        {
            logger.LogError("Не удалось создать администратора: {Errors}", string.Join("; ", result.Errors.Select(e => e.Description)));
            return;
        }

        await userManager.AddToRoleAsync(admin, Permissions.BuiltInRoles.Admin);
        logger.LogInformation("Создан администратор {UserName}.", userName);
    }

    private async Task SeedDepartmentsAsync(CancellationToken cancellationToken)
    {
        if (await db.Departments.AnyAsync(cancellationToken))
            return;

        db.Departments.Add(new Department("Администрация"));
        db.Departments.Add(new Department("Производство"));
        db.Departments.Add(new Department("Закупки"));
        await db.SaveChangesAsync(cancellationToken);
    }
}
