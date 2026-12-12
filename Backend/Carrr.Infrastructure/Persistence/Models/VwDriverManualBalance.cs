using System;
using System.Collections.Generic;

namespace Carrr.Infrastructure.Persistence.Models;

public partial class VwDriverManualBalance
{
    public int DriverId { get; set; }

    public string FullName { get; set; } = null!;

    public decimal? ManualBalance { get; set; }
}
