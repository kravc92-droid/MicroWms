using Procurement.Domain.Common;

namespace Procurement.Domain.Entities;

public class Department : Entity
{
    public string Name { get; private set; } = default!;

    private Department() { }

    public Department(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Название подразделения не может быть пустым.", "department_empty_name");

        Name = name;
    }

    public void Rename(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Название подразделения не может быть пустым.", "department_empty_name");

        Name = name;
    }
}
