namespace Procurement.Application.Dto;

public record ItemDto(
    Guid Id,
    string Name,
    string? Code,
    string? Url,
    decimal Quantity,
    string Unit,
    string Status,
    string? Supplier,
    string? SupplierOrderNo,
    Guid? OrderedById,
    DateTime? OrderedAtUtc,
    DateOnly? ExpectedDeliveryDate,
    DateTime? DeliveredAtUtc,
    string? Note);

public record CommentDto(Guid Id, Guid? ItemId, Guid AuthorId, string Text, DateTime CreatedAtUtc, DateTime? EditedAtUtc);

public record HistoryEventDto(Guid Id, Guid? ItemId, Guid UserId, string EventType, string Payload, DateTime CreatedAtUtc);

public record RequestSummaryDto(
    Guid Id,
    string Number,
    string Title,
    string Status,
    string Priority,
    DateOnly RequiredByDate,
    Guid DepartmentId,
    Guid CreatedById,
    DateTime CreatedAtUtc,
    Guid? AssignedBuyerId,
    int ItemsCount,
    int ActiveItemsCount,
    string? CreatedByName = null,
    string? AssignedBuyerName = null);

public record RequestDetailDto(
    Guid Id,
    string Number,
    string Title,
    string Status,
    string Priority,
    DateOnly RequiredByDate,
    Guid DepartmentId,
    Guid CreatedById,
    DateTime CreatedAtUtc,
    Guid? AssignedBuyerId,
    Guid? ApprovedById,
    DateTime? ApprovedAtUtc,
    string? CancellationReason,
    IReadOnlyList<ItemDto> Items,
    IReadOnlyList<CommentDto> Comments,
    IReadOnlyList<HistoryEventDto> Events,
    string? CreatedByName = null,
    string? AssignedBuyerName = null);

public record ItemInput(string Name, string? Code, string? Url, decimal Quantity, string Unit, string? Note);

public record PagedResult<T>(IReadOnlyList<T> Items, int Total);

public record RequestFilter(
    string? Search = null,
    string? Status = null,
    string? Priority = null,
    Guid? DepartmentId = null,
    DateTime? RequiredByFrom = null,
    DateTime? RequiredByTo = null,
    int Page = 1,
    int PageSize = 50);
