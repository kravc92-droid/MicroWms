using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Procurement.Application.Abstractions;

namespace Procurement.Infrastructure.Auth;

public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid? UserId =>
        Guid.TryParse(accessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? accessor.HttpContext?.User.FindFirstValue("sub"), out var id)
            ? id
            : null;

    public string? UserName => accessor.HttpContext?.User.FindFirstValue(ClaimTypes.Name);

    public string? IpAddress => accessor.HttpContext?.Connection.RemoteIpAddress?.ToString();

    public Guid CorrelationId =>
        Guid.TryParse(accessor.HttpContext?.Request.Headers["X-Correlation-Id"].FirstOrDefault(), out var id)
            ? id
            : Guid.NewGuid();
}
