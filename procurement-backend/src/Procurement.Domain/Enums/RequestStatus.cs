namespace Procurement.Domain.Enums;

public enum RequestStatus
{
    Draft = 0,
    OnApproval = 1,
    Approved = 2,
    PartiallyOrdered = 3,
    Ordered = 4,
    PartiallyDelivered = 5,
    Delivered = 6,
    Cancelled = 7,
}
