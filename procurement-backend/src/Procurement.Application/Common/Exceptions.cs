namespace Procurement.Application.Common;

public class NotFoundException(string entityName, object key)
    : Exception($"{entityName} '{key}' не найден.")
{
    public string EntityName { get; } = entityName;
}

public class ForbiddenAccessException(string? message = null) : Exception(message ?? "Недостаточно прав.");

public class ConflictException(string message) : Exception(message);
