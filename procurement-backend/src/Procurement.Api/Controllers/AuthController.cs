using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Procurement.Application.Abstractions;
using Procurement.Infrastructure.Identity;

namespace Procurement.Api.Controllers;

public record LoginRequest(string UserName, string Password);
public record LoginResponse(string AccessToken, string UserName, string DisplayName, IReadOnlyList<string> Roles, IReadOnlyList<string> Permissions);
public record MeResponse(Guid Id, string UserName, string DisplayName, IReadOnlyList<string> Roles, IReadOnlyList<string> Permissions);

[ApiController]
[Route("api/auth")]
public class AuthController(
    UserManager<ApplicationUser> userManager,
    SignInManager<ApplicationUser> signInManager,
    IUserDirectory userDirectory,
    IJwtTokenGenerator tokenGenerator) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await userManager.FindByNameAsync(request.UserName);

        if (user is null)
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Неверное имя пользователя или пароль.");

        var result = await signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (!result.Succeeded)
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Неверное имя пользователя или пароль.");

        var roles = (await userManager.GetRolesAsync(user)).ToList();
        var permissions = await userDirectory.GetPermissionsAsync(user.Id, cancellationToken);

        var token = tokenGenerator.GenerateToken(user.Id, user.UserName!, user.DisplayName, roles, permissions);

        Response.Headers["Cache-Control"] = "no-store";
        return Ok(new LoginResponse(token, user.UserName!, user.DisplayName, roles, permissions));
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<MeResponse>> Me(CancellationToken cancellationToken)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var info = await userDirectory.FindByIdAsync(userId, cancellationToken);

        if (info is null)
            return Unauthorized();

        var permissions = await userDirectory.GetPermissionsAsync(userId, cancellationToken);
        return Ok(new MeResponse(info.Id, info.UserName, info.DisplayName, info.Roles, permissions));
    }
}
