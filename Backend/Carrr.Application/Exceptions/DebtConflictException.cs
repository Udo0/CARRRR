namespace Carrr.Application.Exceptions;

public sealed class DebtConflictException : Exception
{
    public string Code { get; }

    public DebtConflictException(string code, string message)
        : base(message)
    {
        Code = code;
    }
}