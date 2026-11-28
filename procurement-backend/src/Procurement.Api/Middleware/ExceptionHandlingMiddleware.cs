using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using FluentValidation;
using Procurement.Application.Common;
using Procurement.Domain.Common;

namespace Procurement.Api.Middleware;

public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            await HandleAsync(context, ex);
        }
    }

    private async Task HandleAsync(HttpContext context, Exception exception)
    {
        var (status, title, errors) = exception switch
        {
            ValidationException validation => (StatusCodes.Status400BadRequest, "Ошибка валидации",
                validation.Errors
                    .GroupBy(e => e.PropertyName)
                    .ToDictionary(g => ToCamelCase(g.Key), g => g.Select(e => e.ErrorMessage).ToArray())),
            NotFoundException notFound => (StatusCodes.Status404NotFound, notFound.Message, null),
            ForbiddenAccessException forbidden => (StatusCodes.Status403Forbidden, forbidden.Message, null),
            DomainException domain => (StatusCodes.Status409Conflict, domain.Message, null),
            ConflictException conflict => (StatusCodes.Status409Conflict, conflict.Message, null),
            DbUpdateConcurrencyException => (StatusCodes.Status409Conflict, "Заявка изменена другим пользователем. Обновите данные и повторите.", null),
            InvalidOperationException invalid => (StatusCodes.Status400BadRequest, invalid.Message, null),
            _ => (StatusCodes.Status500InternalServerError, "Внутренняя ошибка сервера.", null),
        };

        if (status == StatusCodes.Status500InternalServerError)
            logger.LogError(exception, "Необработанная ошибка: {Message}", exception.Message);

        var problem = new Dictionary<string, object?>
        {
            ["type"] = $"https://httpstatuses.com/{status}",
            ["title"] = title,
            ["status"] = status,
            ["traceId"] = context.TraceIdentifier,
        };

        if (errors is not null)
            problem["errors"] = errors;

        context.Response.StatusCode = status;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsync(JsonSerializer.Serialize(problem, JsonOptions));
    }

    private static string ToCamelCase(string name) =>
        string.IsNullOrEmpty(name) ? name : char.ToLowerInvariant(name[0]) + name[1..];
}
