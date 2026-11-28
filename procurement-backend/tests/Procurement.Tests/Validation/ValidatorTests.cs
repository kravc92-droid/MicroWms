using FluentValidation;
using FluentValidation.TestHelper;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;
using Procurement.Application.Requests;
using Procurement.Application.Validation;
using Xunit;

namespace Procurement.Tests.Validation;

public class ValidatorTests
{
    private static readonly FakeTimeProvider Time = new(new DateTimeOffset(2026, 11, 28, 10, 0, 0, TimeSpan.Zero));

    private static CreateRequestCommand ValidCommand() => new(
        "Заявка на покупку бумаги",
        "Normal",
        new DateOnly(2026, 12, 31),
        null,
        [new Procurement.Application.Dto.ItemInput("Бумага А4", null, null, 10, "уп", null)]);

    [Fact]
    public async Task ValidCommand_Passes()
    {
        var validator = new CreateRequestCommandValidator(Time);
        var result = await validator.TestValidateAsync(ValidCommand());
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task EmptyTitle_Fails()
    {
        var validator = new CreateRequestCommandValidator(Time);
        var command = ValidCommand() with { Title = "" };
        var result = await validator.TestValidateAsync(command);
        result.ShouldHaveValidationErrorFor(c => c.Title);
    }

    [Fact]
    public async Task PastRequiredByDate_Fails()
    {
        var validator = new CreateRequestCommandValidator(Time);
        var command = ValidCommand() with { RequiredByDate = new DateOnly(2026, 1, 1) };
        var result = await validator.TestValidateAsync(command);
        result.ShouldHaveValidationErrorFor(c => c.RequiredByDate);
    }

    [Fact]
    public async Task EmptyItems_Fails()
    {
        var validator = new CreateRequestCommandValidator(Time);
        var command = ValidCommand() with { Items = [] };
        var result = await validator.TestValidateAsync(command);
        result.ShouldHaveValidationErrorFor(c => c.Items);
    }

    [Fact]
    public async Task ZeroQuantityInItem_Fails()
    {
        var validator = new CreateRequestCommandValidator(Time);
        var command = ValidCommand() with
        {
            Items = [new Procurement.Application.Dto.ItemInput("Бумага", null, null, 0, "уп", null)],
        };

        var result = await validator.TestValidateAsync(command);
        result.ShouldHaveValidationErrorFor("Items[0].Quantity");
    }

    [Fact]
    public void Validators_AreRegisteredInDi()
    {
        var services = new ServiceCollection();
        services.AddSingleton(TimeProvider.System);
        services.AddValidatorsFromAssemblyContaining<CreateRequestCommandValidator>();

        using var provider = services.BuildServiceProvider();
        Assert.NotNull(provider.GetRequiredService<IValidator<CreateRequestCommand>>());
        Assert.NotNull(provider.GetRequiredService<IValidator<AddCommentCommand>>());
    }
}
