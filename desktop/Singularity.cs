using System;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;
using System.Collections.Generic;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Singularity")]
[assembly: AssemblyProduct("Singularity")]
[assembly: AssemblyVersion("1.0.0.0")]

sealed class Singularity : Form {
    const string Origin = "https://singularity.invalid";
    readonly WebView2 view = new WebView2();
    readonly bool test, hands;
    readonly string profile;
    readonly Dictionary<string, ZipArchiveEntry> files = new Dictionary<string, ZipArchiveEntry>();
    ZipArchive archive;
    string headers;
    FormWindowState previous;
    int permissionRequests;
    bool started;

    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    [STAThread]
    static int Main(string[] args) {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using(var app = new Singularity(args)) Application.Run(app);
        return Environment.ExitCode;
    }

    Singularity(string[] args) {
        test = Array.IndexOf(args, "--self-test") >= 0;
        hands = Array.IndexOf(args, "--hands") >= 0;
        profile = test ? Path.Combine(Path.GetTempPath(), "SingularityTest")
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Singularity", "WebView2");
        Text = "SINGULARITY";
        BackColor = Color.FromArgb(3,6,13);
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1200,740);
        MinimumSize = new Size(720,480);
        if(test) {
            Environment.ExitCode = 1;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            Location = new Point(-20000,-20000);
            ClientSize = new Size(860,540);
        } else WindowState = FormWindowState.Maximized;
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        view.AllowExternalDrop = false;
        Controls.Add(view);
    }

    void Log(string text) {
        if(test) File.AppendAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "self-test.log"), text + Environment.NewLine);
    }
    void Fail(string error) {
        if(IsDisposed || Disposing) return;
        Environment.ExitCode = 1;
        if(test) Log(error);
        else MessageBox.Show(this, error, "Singularity", MessageBoxButtons.OK, MessageBoxIcon.Error);
        Close();
    }
    protected override async void OnShown(EventArgs e) {
        base.OnShown(e);
        if(started) return;
        started = true;
        try {
            Log("Starting desktop check");
            var assembly = Assembly.GetExecutingAssembly();
            archive = new ZipArchive(assembly.GetManifestResourceStream("site.zip"), ZipArchiveMode.Read);
            foreach(var entry in archive.Entries) files.Add("/" + entry.FullName.Replace('\\','/'),entry);
            using(var reader = new StreamReader(assembly.GetManifestResourceStream("headers.txt")))
                headers = reader.ReadToEnd().TrimEnd() + "\r\nCache-Control: no-store\r\n";
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            if(IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if(IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.NewWindowRequested += (s,a) => a.Handled = true;
            core.NavigationStarting += (s,a) => a.Cancel = !Local(a.Uri);
            core.PermissionRequested += (s,a) => {
                permissionRequests++;
                a.SavesInProfile = false;
                // Leave camera permission to the native WebView2 prompt.
                if(test || !Local(a.Uri) || a.PermissionKind != CoreWebView2PermissionKind.Camera)
                    a.State = CoreWebView2PermissionState.Deny;
            };
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
            core.WebResourceRequested += Serve;
            core.ContainsFullScreenElementChanged += (s,a) => {
                if(core.ContainsFullScreenElement) {
                    previous = WindowState;
                    WindowState = FormWindowState.Normal;
                    FormBorderStyle = FormBorderStyle.None;
                    WindowState = FormWindowState.Maximized;
                } else {
                    WindowState = FormWindowState.Normal;
                    FormBorderStyle = FormBorderStyle.Sizable;
                    WindowState = previous;
                }
            };
            core.NavigationCompleted += (s,a) => {
                if(!a.IsSuccess && a.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                    Fail("The local scene could not load. " + a.WebErrorStatus);
            };
            core.ProcessFailed += (s,a) => {
                if(a.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                   a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                    Fail("The graphics window stopped. Reopen Singularity to restart the scene.");
            };
            if(test) await Check(core);
            else core.Navigate(Origin + (hands ? "/?view=system&seed=42&check=hands" : "/"));
        } catch(WebView2RuntimeNotFoundException) {
            Fail("Install Microsoft Edge WebView2 Evergreen Runtime for Windows x64, then reopen Singularity.");
        } catch(Exception ex) { Fail(ex.Message); }
    }
    static bool Local(string url) {
        return url.StartsWith(Origin + "/",StringComparison.Ordinal);
    }
    static string Mime(string path) {
        switch(Path.GetExtension(path)) {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".wasm": return "application/wasm";
            case ".svg": return "image/svg+xml";
            case ".webp": return "image/webp";
            case ".woff2": return "font/woff2";
            case ".txt": return "text/plain; charset=utf-8";
            default: return "application/octet-stream";
        }
    }
    // The entire app, including module workers, is served from the embedded
    // build. No socket, Node process or filesystem URL.
    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e) {
        var env = view.CoreWebView2.Environment;
        var req = e.Request;
        if(req.Uri.StartsWith("blob:" + Origin + "/",StringComparison.Ordinal) || req.Uri.StartsWith("data:")) return;
        var path = new Uri(req.Uri).AbsolutePath;
        if(path == "/") path = "/index.html";
        ZipArchiveEntry file;
        if(!Local(req.Uri) || (req.Method != "GET" && req.Method != "HEAD") || !files.TryGetValue(path,out file)) {
            e.Response = env.CreateWebResourceResponse(null,404,"Not Found",headers);
            Log("Blocked " + path);
            return;
        }
        var body = new MemoryStream((int)file.Length);
        if(req.Method == "GET") using(var content = file.Open()) content.CopyTo(body);
        body.Position = 0;
        e.Response = env.CreateWebResourceResponse(body,200,"OK",headers + "Content-Type: " + Mime(path) + "\r\n");
    }
    async Task Ready(CoreWebView2 core,string url,string js,string label) {
        core.Navigate(Origin + url);
        for(int i=0;i<240;i++) {
            await Task.Delay(250);
            if(await core.ExecuteScriptAsync("Boolean(" + js + ")") == "true") {
                Log("Passed " + label);
                return;
            }
        }
        throw new Exception("Timed out " + label + " " + await core.ExecuteScriptAsync("document.body.innerText.slice(0,350)"));
    }
    async Task Check(CoreWebView2 core) {
        await Ready(core,"/","document.querySelector('canvas[data-ready=true]') && window.isSecureContext && document.querySelectorAll('#film button').length===18 && document.fonts.check('500 40px \"Cormorant Garamond\"') && document.fonts.check('16px \"IBM Plex Sans\"')","First Light, scene strip and local fonts");
        await Ready(core,"/?view=system&seed=42&check=hands","document.querySelector('canvas[data-ready=true]') && document.querySelector('#beginCheck') && document.querySelector('#hands').getAttribute('aria-pressed')==='false' && navigator.mediaDevices","hand controls with camera off");
        await Ready(core,"/diagnostics.html","document.querySelector('#graphics')?.textContent==='Frame rendered' && document.querySelector('#vision')?.textContent==='Inference passed'","WebGL and generated frame through the hand worker");
        await Ready(core,"/?scene=event-horizon&seed=42","document.querySelector('canvas[data-ready=true]') && document.body.dataset.scene==='event-horizon'","Event Horizon");
        await Ready(core,"/?scene=planetary-nebula&seed=42","document.querySelector('canvas[data-ready=true]') && document.body.dataset.scene==='planetary-nebula' && document.querySelector('canvas').dataset.effect==='3 gas shells'","Planetary Nebula");
        await Ready(core,"/?scene=white-dwarf&seed=42","document.querySelector('canvas[data-ready=true]') && document.body.dataset.scene==='white-dwarf' && document.querySelector('canvas').dataset.effect.endsWith('fragments')","White Dwarf");
        await Ready(core,"/?scene=lava-world&seed=42","document.querySelector('canvas[data-ready=true]') && document.body.dataset.scene==='lava-world'","Lava World");
        await Ready(core,"/?scene=lava-fountains&seed=42","document.querySelector('canvas[data-ready=true]') && document.body.dataset.scene==='lava-fountains' && document.querySelector('canvas').dataset.effect.endsWith('droplets')","Lava Fountains");
        if(permissionRequests != 0) throw new Exception("Unexpected permission request");
        Log("Passed desktop check without permissions");
        Environment.ExitCode = 0;
        Close();
    }
    protected override void OnFormClosed(FormClosedEventArgs e) {
        view.Dispose();
        if(archive!=null) archive.Dispose();
        base.OnFormClosed(e);
    }
}
