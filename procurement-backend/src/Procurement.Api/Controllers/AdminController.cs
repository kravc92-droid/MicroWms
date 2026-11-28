using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Procurement.Application.Admin;
using Procurement.Api.Auth;
using Procurement.Application.Common;

namespace Procurement.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize]
public class AdminController(
    CreateUserHandler createUser,
    UpdateUserHandler updateUser,
    ListUsersHandler listUsers,
    ListDepartmentsHandler listDepartments,
    CreateDepartmentHandler createDepartment,
    RenameDepartmentHandler renameDepartment,
    ListRolesHandler listRoles,
    SetRolePermissionsHandler setRolePermissions,
    GetAuditLogHandler getAuditLog) : ControllerBase
{
    [HttpGet("users")]
    [HasPermission(Permissions.AdminUsers)]
    public async Task<IActionResult> Users(CancellationToken cancellationToken)
        => Ok(await listUsers.Handle(cancellationToken));

    [HttpPost("users")]
    [HasPermission(Permissions.AdminUsers)]
    public async Task<IActionResult> CreateUser(CreateUserCommand command, CancellationToken cancellationToken)
        => Ok(await createUser.Handle(command, cancellationToken));

    [HttpPut("users/{id:guid}")]
    [HasPermission(Permissions.AdminUsers)]
    public async Task<IActionResult> UpdateUser(Guid id, UpdateUserCommand command, CancellationToken cancellationToken)
        => Ok(await updateUser.Handle(command with { UserId = id }, cancellationToken));

    [HttpGet("departments")]
    public async Task<IActionResult> Departments(CancellationToken cancellationToken)
        => Ok(await listDepartments.Handle(cancellationToken));

    [HttpPost("departments")]
    [HasPermission(Permissions.AdminDepartments)]
    public async Task<IActionResult> CreateDepartment(CreateDepartmentCommand command, CancellationToken cancellationToken)
        => Ok(await createDepartment.Handle(command, cancellationToken));

    [HttpPut("departments/{id:guid}")]
    [HasPermission(Permissions.AdminDepartments)]
    public async Task<IActionResult> RenameDepartment(Guid id, RenameDepartmentCommand command, CancellationToken cancellationToken)
    {
        await renameDepartment.Handle(command with { DepartmentId = id }, cancellationToken);
        return NoContent();
    }

    [HttpGet("roles")]
    [HasPermission(Permissions.AdminRoles)]
    public async Task<IActionResult> Roles(CancellationToken cancellationToken)
        => Ok(await listRoles.Handle(cancellationToken));

    [HttpPut("roles/{roleName}/permissions")]
    [HasPermission(Permissions.AdminRoles)]
    public async Task<IActionResult> SetRolePermissions(string roleName, SetRolePermissionsCommand command, CancellationToken cancellationToken)
        => Ok(await setRolePermissions.Handle(command with { RoleName = roleName }, cancellationToken));

    [HttpGet("audit")]
    [HasPermission(Permissions.AdminAudit)]
    public async Task<IActionResult> Audit(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        [FromQuery] string? entityType = null,
        CancellationToken cancellationToken = default)
        => Ok(await getAuditLog.Handle(page, pageSize, entityType, cancellationToken));
}
