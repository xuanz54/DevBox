import { filesystem, os, window as nw } from '@neutralinojs/lib';

export function isNativeApp(): boolean {
  return typeof window.NL_APPID === 'string';
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function tempDir(): Promise<string> {
  try {
    const dir = await os.getPath('temp');
    if (dir) return `${dir}\\devbox-screen`;
  } catch {
    /* fall through */
  }
  const fallback = (window.NL_DATAPATH || window.NL_PATH || '.').replace(/[\\/]+$/, '');
  return `${fallback}\\devbox-screen`;
}

function quote(path: string): string {
  return `"${path.replace(/"/g, '""')}"`;
}

/**
 * Windows 全局取色器：PowerShell 里编译一个 WinForms 小窗，实时读取光标下的屏幕像素。
 * 面板上只有中文（写成 C# 的 \uXXXX 转义，脚本本身保持纯 ASCII，避免 PowerShell 5.1 的编码坑）。
 */
const PICKER_SCRIPT = String.raw`param([string]$Out)

$code = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

public class DevBoxGlobalPicker : Form
{
    private const int MOD_ALT = 0x0001;
    private const int MOD_CONTROL = 0x0002;
    private const int WM_HOTKEY = 0x0312;
    private const int WM_NCLBUTTONDOWN = 0x00A1;
    private const int HTCAPTION = 0x0002;
    private const int WS_EX_TOOLWINDOW = 0x00000080;

    [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr hWnd, int id, int fsModifiers, int vk);
    [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    [DllImport("user32.dll")] private static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll")] private static extern bool ReleaseCapture();
    [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);
    [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] private static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);

    private string outPath;
    private Timer timer;
    private DateTime started;
    private Bitmap buffer;
    private PictureBox preview;
    private Label hexLabel;
    private Label rgbLabel;
    private Label hintLabel;
    private float scale = 1f;
    private string currentHex = "#000000";
    private int lastX = 0;
    private int lastY = 0;
    private bool hasSample = false;
    private bool finished = false;
    private bool hotkeyOk = false;

    public DevBoxGlobalPicker(string path)
    {
        outPath = path;
        started = DateTime.Now;

        try
        {
            using (Graphics g = Graphics.FromHwnd(IntPtr.Zero))
            {
                scale = g.DpiX / 96f;
            }
        }
        catch
        {
            scale = 1f;
        }
        if (scale < 1f) scale = 1f;

        buffer = new Bitmap(P(25), P(25));

        SuspendLayout();
        Text = "\u5C4F\u5E55\u53D6\u8272";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        TopMost = true;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(23, 27, 30);
        ClientSize = new Size(P(388), P(140));
        DoubleBuffered = true;
        Font = new Font("Microsoft YaHei UI", 9F);

        Screen scr = Screen.FromPoint(Cursor.Position);
        Rectangle wa = scr.WorkingArea;
        int px = Cursor.Position.X + P(28);
        int py = Cursor.Position.Y + P(28);
        if (px + Width > wa.Right) px = Cursor.Position.X - Width - P(28);
        if (py + Height > wa.Bottom) py = Cursor.Position.Y - Height - P(28);
        if (px < wa.Left) px = wa.Left;
        if (py < wa.Top) py = wa.Top;
        Location = new Point(px, py);

        preview = new PictureBox();
        preview.Location = new Point(P(16), P(20));
        preview.Size = new Size(P(100), P(100));
        preview.BackColor = Color.Black;
        preview.SizeMode = PictureBoxSizeMode.StretchImage;
        Controls.Add(preview);

        hexLabel = new Label();
        hexLabel.AutoSize = false;
        hexLabel.Location = new Point(P(130), P(8));
        hexLabel.Size = new Size(P(242), P(42));
        hexLabel.Font = new Font("Consolas", 22F, FontStyle.Bold);
        hexLabel.ForeColor = Color.FromArgb(245, 249, 252);
        hexLabel.Text = "#------";
        Controls.Add(hexLabel);

        rgbLabel = new Label();
        rgbLabel.AutoSize = false;
        rgbLabel.Location = new Point(P(132), P(52));
        rgbLabel.Size = new Size(P(242), P(20));
        rgbLabel.ForeColor = Color.FromArgb(150, 165, 175);
        rgbLabel.Text = "rgb(-, -, -)";
        Controls.Add(rgbLabel);

        hintLabel = new Label();
        hintLabel.AutoSize = false;
        hintLabel.Location = new Point(P(132), P(72));
        hintLabel.Size = new Size(P(242), P(20));
        hintLabel.ForeColor = Color.FromArgb(118, 134, 144);
        hintLabel.Text = "Ctrl+Alt+O \u53D6\u8272 \u00B7 Esc \u53D6\u6D88";
        Controls.Add(hintLabel);

        Button pickBtn = MakeButton("\u53D6\u8272", new Point(P(132), P(98)), Color.FromArgb(88, 204, 2));
        pickBtn.Click += delegate { Finish(false); };
        Controls.Add(pickBtn);

        Button cancelBtn = MakeButton("\u53D6\u6D88", new Point(P(246), P(98)), Color.FromArgb(58, 68, 74));
        cancelBtn.Click += delegate { Finish(true); };
        Controls.Add(cancelBtn);

        MouseDown += delegate(object s, MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left)
            {
                ReleaseCapture();
                SendMessage(Handle, WM_NCLBUTTONDOWN, HTCAPTION, 0);
            }
        };

        timer = new Timer();
        timer.Interval = 55;
        timer.Tick += delegate { Tick(); };
        timer.Start();

        ResumeLayout(false);
    }

    private int P(int value)
    {
        return (int)Math.Round(value * scale);
    }

    private Button MakeButton(string text, Point loc, Color bg)
    {
        Button b = new Button();
        b.Text = text;
        b.Location = loc;
        b.Size = new Size(P(104), P(30));
        b.FlatStyle = FlatStyle.Flat;
        b.FlatAppearance.BorderSize = 0;
        b.BackColor = bg;
        b.ForeColor = Color.White;
        b.Font = new Font("Microsoft YaHei UI", 9F, FontStyle.Bold);
        b.Cursor = Cursors.Hand;
        return b;
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams cp = base.CreateParams;
            cp.ExStyle |= WS_EX_TOOLWINDOW;
            return cp;
        }
    }

    protected override bool ShowWithoutActivation
    {
        get { return true; }
    }

    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        // 由 DevBox 隐藏自身后启动时，进程的 STARTUPINFO 可能带 SW_HIDE，
        // 会把第一次显示吞掉。这里显式再显示一次，并保持不抢焦点。
        ShowWindow(Handle, 5);
        SetWindowPos(Handle, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        hotkeyOk = RegisterHotKey(Handle, 1, MOD_CONTROL | MOD_ALT, (int)Keys.O);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!finished) WriteResult(true);
        try
        {
            UnregisterHotKey(Handle, 1);
        }
        catch
        {
        }
        base.OnFormClosing(e);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WM_HOTKEY)
        {
            if (m.WParam.ToInt32() == 1) { Finish(false); return; }
        }
        base.WndProc(ref m);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        using (Pen p = new Pen(Color.FromArgb(88, 204, 2), Math.Max(2f, P(2))))
        {
            float inset = Math.Max(1f, P(1));
            e.Graphics.DrawRectangle(p, inset, inset, Width - inset * 2 - 1, Height - inset * 2 - 1);
        }
    }

    private void Tick()
    {
        if (finished) return;
        if ((DateTime.Now - started).TotalSeconds > 120) { Finish(true); return; }

        if (Pressed(0x1B)) { Finish(true); return; }
        if (!hotkeyOk && Pressed(0x11) && Pressed(0x12) && Pressed(0x4F))
        {
            Finish(false);
            return;
        }

        Point c = Cursor.Position;
        if (!Bounds.Contains(c)) Sample(c);
        DrawPreview();
    }

    private bool Pressed(int vk)
    {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    private void Sample(Point c)
    {
        int n = buffer.Width;
        int half = n / 2;
        Rectangle vs = SystemInformation.VirtualScreen;
        int sx = c.X - half;
        int sy = c.Y - half;
        if (sx < vs.Left) sx = vs.Left;
        if (sy < vs.Top) sy = vs.Top;
        if (sx + n > vs.Right) sx = vs.Right - n;
        if (sy + n > vs.Bottom) sy = vs.Bottom - n;
        try
        {
            using (Graphics g = Graphics.FromImage(buffer))
            {
                g.CopyFromScreen(sx, sy, 0, 0, new Size(n, n), CopyPixelOperation.SourceCopy);
            }
        }
        catch
        {
            return;
        }
        int px = c.X - sx;
        int py = c.Y - sy;
        if (px < 0 || py < 0 || px >= n || py >= n) return;
        Color col = buffer.GetPixel(px, py);
        currentHex = string.Format("#{0:x2}{1:x2}{2:x2}", col.R, col.G, col.B);
        lastX = c.X;
        lastY = c.Y;
        hasSample = true;
        hexLabel.Text = currentHex.ToUpperInvariant();
        rgbLabel.Text = string.Format("rgb({0}, {1}, {2})", col.R, col.G, col.B);
    }

    private void DrawPreview()
    {
        if (!hasSample) return;
        int side = preview.Width;
        Bitmap scaled = new Bitmap(side, side);
        using (Graphics g = Graphics.FromImage(scaled))
        {
            g.InterpolationMode = InterpolationMode.NearestNeighbor;
            g.PixelOffsetMode = PixelOffsetMode.Half;
            g.DrawImage(buffer, new Rectangle(0, 0, side, side));
            float mid = side / 2f;
            using (Pen p = new Pen(Color.FromArgb(110, 255, 255, 255), Math.Max(1f, scale)))
            {
                g.DrawLine(p, mid, 0, mid, side);
                g.DrawLine(p, 0, mid, side, mid);
            }
            using (Pen p2 = new Pen(Color.Black, Math.Max(1f, scale)))
            {
                float box = P(6);
                g.DrawRectangle(p2, mid - box / 2f, mid - box / 2f, box, box);
            }
        }
        Image old = preview.Image;
        preview.Image = scaled;
        if (old != null) old.Dispose();
    }

    private void Finish(bool cancelled)
    {
        if (finished) return;
        finished = true;
        timer.Stop();
        WriteResult(cancelled);
        Close();
    }

    private void WriteResult(bool cancelled)
    {
        string json;
        if (cancelled || !hasSample)
        {
            json = "{\"cancelled\":true}";
        }
        else
        {
            json = string.Format("{{\"hex\":\"{0}\",\"x\":{1},\"y\":{2}}}", currentHex, lastX, lastY);
        }
        try
        {
            File.WriteAllText(outPath, json, new UTF8Encoding(false));
        }
        catch
        {
        }
    }
}

public static class DevBoxPickerProgram
{
    [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();

    public static void Main(string[] args)
    {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        string path = args.Length > 0 ? args[0] : "devbox-pick.json";
        Application.Run(new DevBoxGlobalPicker(path));
    }
}
'@

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$refs = @([System.Windows.Forms.Form].Assembly.Location, [System.Drawing.Bitmap].Assembly.Location)
Add-Type -TypeDefinition $code -ReferencedAssemblies $refs
[DevBoxPickerProgram]::Main(@($Out))
`;

/**
 * 调起系统级取色器：DevBox 先隐藏，浮窗实时显示光标下的颜色。
 * 返回选中的 HEX；用户取消或超时返回 null。
 */
export async function pickGlobalColor(): Promise<string | null> {
  if (!isNativeApp()) {
    const value = await browserEyeDropper();
    return value;
  }

  const dir = await tempDir();
  try {
    await filesystem.createDirectory(dir);
  } catch {
    /* already exists */
  }

  const scriptPath = `${dir}\\global-picker.ps1`;
  const outPath = `${dir}\\pick-${Date.now()}.json`;
  await filesystem.writeFile(scriptPath, PICKER_SCRIPT);

  let hidden = false;
  try {
    try {
      await nw.hide();
      hidden = true;
      await delay(150);
    } catch {
      /* keep window visible if hide fails */
    }

    const result = await os.execCommand(
      `powershell -NoProfile -STA -ExecutionPolicy Bypass -File ${quote(scriptPath)} -Out ${quote(outPath)}`,
    );

    let raw = '';
    try {
      raw = await filesystem.readFile(outPath);
    } catch {
      /* missing result file */
    }
    void filesystem.remove(outPath).catch(() => undefined);

    if (!raw) {
      const reason = (result.stdErr || result.stdOut || '').trim();
      throw new Error(reason || '取色器没有返回结果，请重试');
    }

    const data = JSON.parse(raw) as { hex?: string; cancelled?: boolean };
    if (data.cancelled || !data.hex) return null;
    return data.hex;
  } finally {
    if (hidden) {
      try {
        await nw.show();
        await nw.focus();
      } catch {
        /* ignore */
      }
    }
  }
}

/** 浏览器环境下退回 Chromium 自带的 EyeDropper。 */
export async function browserEyeDropper(): Promise<string | null> {
  const Picker = (
    window as unknown as {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    }
  ).EyeDropper;
  if (!Picker) throw new Error('当前浏览器不支持取色器，请使用桌面版 DevBox');
  const result = await new Picker().open();
  return result.sRGBHex || null;
}
