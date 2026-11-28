using FluentValidation;
using Procurement.Application.Dto;
using Procurement.Application.Requests;

namespace Procurement.Application.Validation;

public class ItemInputValidator : AbstractValidator<ItemInput>
{
    public ItemInputValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Укажите наименование позиции.")
            .MaximumLength(200);

        RuleFor(x => x.Quantity)
            .GreaterThan(0).WithMessage("Количество должно быть больше нуля.");

        RuleFor(x => x.Unit)
            .NotEmpty().WithMessage("Укажите единицу измерения.")
            .MaximumLength(20);
    }
}

public class CreateRequestCommandValidator : AbstractValidator<CreateRequestCommand>
{
    public CreateRequestCommandValidator(TimeProvider timeProvider)
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Укажите название заявки.")
            .MaximumLength(200);

        RuleFor(x => x.RequiredByDate)
            .NotEmpty()
            .Must(date => date >= DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime.Date))
            .WithMessage("Срок поставки не может быть в прошлом.");

        RuleFor(x => x.Items)
            .NotEmpty().WithMessage("Добавьте хотя бы одну позицию.");

        RuleForEach(x => x.Items).SetValidator(new ItemInputValidator());
    }
}

public class UpdateRequestCommandValidator : AbstractValidator<UpdateRequestCommand>
{
    public UpdateRequestCommandValidator(TimeProvider timeProvider)
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .MaximumLength(200);

        RuleFor(x => x.RequiredByDate)
            .Must(date => date >= DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime.Date))
            .WithMessage("Срок поставки не может быть в прошлом.");

        RuleForEach(x => x.Items!).SetValidator(new ItemInputValidator());
    }
}

public class AddCommentCommandValidator : AbstractValidator<AddCommentCommand>
{
    public AddCommentCommandValidator()
    {
        RuleFor(x => x.Text)
            .NotEmpty().WithMessage("Текст пометки не может быть пустым.")
            .MaximumLength(4000);
    }
}

public class CancelRequestCommandValidator : AbstractValidator<CancelRequestCommand>
{
    public CancelRequestCommandValidator()
    {
        RuleFor(x => x.Reason)
            .NotEmpty().WithMessage("Укажите причину отмены.")
            .MaximumLength(1000);
    }
}
