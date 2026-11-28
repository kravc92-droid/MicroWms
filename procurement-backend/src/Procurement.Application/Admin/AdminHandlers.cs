using Microsoft.EntityFrameworkCore;
using Procurement.Application.Abstractions;
using Procurement.Application.Common;
using Procurement.Application.Dto;
using Procurement.Domain.Entities;

namespace Procurement.Application.Admin;

public record UserDto(Guid Id, string UserName, string DisplayName, string? Email, Guid? DepartmentId, IReadOnlyList<string> Roles);
public record CreateUserCommand(string UserName, string Password, string DisplayName, string? Email, Guid? DepartmentId, IReadOnlyList<string> Roles);
public record UpdateUserCommand(Guid UserId, Guid? DepartmentId, IReadOnlyList<string>? Roles, string? NewPassword, bool ClearDepartment = false);

public record DepartmentDto(Guid Id, string Name);
public record CreateDepartmentCommand(string Name);
public record RenameDepartmentCommand(Guid DepartmentId, string Name);

public record RoleDto(string Name, IReadOnlyList<string> Permissions);
public record SetRolePermissionsCommand(string RoleName, IReadOnlyList<string> Permissions);

public record AuditEntryDto(Guid Id, Guid? UserId, string EntityType, string EntityId, string Action, string Changes, DateTime CreatedAtUtc, string? IpAddress);

public class CreateUserHandler(IUserDirectory users)
{
    public async Task<UserDto> Handle(CreateUserCommand command, CancellationToken cancellationToken)
    {
        var userId = await users.CreateAsync(
            command.UserName.Trim(),
            command.Password,
            command.DisplayName.Trim(),
            command.Email,
            command.DepartmentId,
            command.Roles,
            cancellationToken);

        var info = await users.FindByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Пользователь", userId);

        return new UserDto(info.Id, info.UserName, info.DisplayName, info.Email, info.DepartmentId, info.Roles);
    }
}

public class UpdateUserHandler(IUserDirectory users)
{
    public async Task<UserDto> Handle(UpdateUserCommand command, CancellationToken cancellationToken)
    {
        var info = await users.FindByIdAsync(command.UserId, cancellationToken)
            ?? throw new NotFoundException("Пользователь", command.UserId);

        if (command.Roles is not null)
            await users.SetRolesAsync(command.UserId, command.Roles, cancellationToken);

        if (command.NewPassword is not null)
            await users.SetPasswordAsync(command.UserId, command.NewPassword, cancellationToken);

        if (command.ClearDepartment)
            await users.SetDepartmentAsync(command.UserId, null, cancellationToken);
        else if (command.DepartmentId is not null)
            await users.SetDepartmentAsync(command.UserId, command.DepartmentId, cancellationToken);

        var updated = await users.FindByIdAsync(command.UserId, cancellationToken)
            ?? throw new NotFoundException("Пользователь", command.UserId);

        return new UserDto(updated.Id, updated.UserName, updated.DisplayName, updated.Email, updated.DepartmentId, updated.Roles);
    }
}

public class ListUsersHandler(IUserDirectory users)
{
    public async Task<IReadOnlyList<UserDto>> Handle(CancellationToken cancellationToken)
    {
        var list = await users.ListAsync(cancellationToken);
        return list.Select(u => new UserDto(u.Id, u.UserName, u.DisplayName, u.Email, u.DepartmentId, u.Roles)).ToList();
    }
}

public class ListDepartmentsHandler(IApplicationDbContext db)
{
    public async Task<IReadOnlyList<DepartmentDto>> Handle(CancellationToken cancellationToken)
        => await db.Departments
            .AsNoTracking()
            .OrderBy(d => d.Name)
            .Select(d => new DepartmentDto(d.Id, d.Name))
            .ToListAsync(cancellationToken);
}

public class CreateDepartmentHandler(IApplicationDbContext db)
{
    public async Task<DepartmentDto> Handle(CreateDepartmentCommand command, CancellationToken cancellationToken)
    {
        var department = new Department(command.Name.Trim());
        db.Departments.Add(department);
        await db.SaveChangesAsync(cancellationToken);
        return new DepartmentDto(department.Id, department.Name);
    }
}

public class RenameDepartmentHandler(IApplicationDbContext db)
{
    public async Task Handle(RenameDepartmentCommand command, CancellationToken cancellationToken)
    {
        var department = await db.Departments
            .FirstOrDefaultAsync(d => d.Id == command.DepartmentId, cancellationToken)
            ?? throw new NotFoundException("Подразделение", command.DepartmentId);

        department.Rename(command.Name.Trim());
        await db.SaveChangesAsync(cancellationToken);
    }
}

public class ListRolesHandler(IUserDirectory users)
{
    public async Task<IReadOnlyList<RoleDto>> Handle(CancellationToken cancellationToken)
    {
        var roleNames = await users.ListRoleNamesAsync(cancellationToken);
        var permissions = await users.GetRolePermissionsAsync(cancellationToken);

        return roleNames
            .Select(name => new RoleDto(name, permissions.TryGetValue(name, out var list) ? list : []))
            .ToList();
    }
}

public class SetRolePermissionsHandler(IUserDirectory users)
{
    public async Task<RoleDto> Handle(SetRolePermissionsCommand command, CancellationToken cancellationToken)
    {
        await users.SetRolePermissionsAsync(command.RoleName, command.Permissions, cancellationToken);
        var permissions = await users.GetRolePermissionsAsync(cancellationToken);
        return new RoleDto(command.RoleName, permissions.TryGetValue(command.RoleName, out var list) ? list : []);
    }
}

public class GetAuditLogHandler(IApplicationDbContext db)
{
    public async Task<PagedResult<AuditEntryDto>> Handle(int page, int pageSize, string? entityType, CancellationToken cancellationToken)
    {
        var source = db.AuditLogs.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(entityType))
            source = source.Where(a => a.EntityType == entityType);

        var total = await source.CountAsync(cancellationToken);

        var items = await source
            .OrderByDescending(a => a.CreatedAtUtc)
            .Skip((Math.Max(page, 1) - 1) * Math.Clamp(pageSize, 1, 200))
            .Take(Math.Clamp(pageSize, 1, 200))
            .Select(a => new AuditEntryDto(a.Id, a.UserId, a.EntityType, a.EntityId, a.Action, a.Changes, a.CreatedAtUtc, a.IpAddress))
            .ToListAsync(cancellationToken);

        return new PagedResult<AuditEntryDto>(items, total);
    }
}
