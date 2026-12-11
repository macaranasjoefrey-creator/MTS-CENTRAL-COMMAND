using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MTS.Agent.Security;
using MTS.Agent.Service;

var builder = Host.CreateApplicationBuilder(args);

builder.Services.AddWindowsService(options =>
{
    options.ServiceName = "MTS.Agent.Service";
});

builder.Services.AddSingleton<DpapiDeviceIdentityStore>();
builder.Services.AddHttpClient("CentralCommand", client =>
{
    var baseUrl = Environment.GetEnvironmentVariable("MTS_CENTRAL_COMMAND_URL") ?? "https://localhost:3000";
    client.BaseAddress = new Uri(baseUrl);
    client.Timeout = TimeSpan.FromSeconds(20);
});
builder.Services.AddHostedService<AgentWorker>();

var host = builder.Build();
host.Run();
