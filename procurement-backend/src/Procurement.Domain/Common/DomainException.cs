namespace Procurement.Domain.Common;

public class DomainException(string message, string code = "domain_rule_violation")
    : Exception(message)
{
    public string Code { get; } = code;
}
