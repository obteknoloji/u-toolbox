using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace AudioBridge
{
    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    internal class MMDeviceEnumeratorComObject { }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection ppDevices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
        [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string pwstrId, out IMMDevice ppDevice);
    }

    [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceCollection
    {
        [PreserveSig] int GetCount(out int pcDevices);
        [PreserveSig] int Item(int nDevice, out IMMDevice ppDevice);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDevice
    {
        [PreserveSig] int Activate([In] ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
        [PreserveSig] int OpenPropertyStore(int stgmAccess, out IPropertyStore ppProperties);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
        [PreserveSig] int GetState(out int pdwState);
    }

    [Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPropertyStore
    {
        [PreserveSig] int GetCount(out int cProps);
        [PreserveSig] int GetAt(int iProp, out PropertyKey pkey);
        [PreserveSig] int GetValue(ref PropertyKey key, out PropVariant pv);
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct PropertyKey
    {
        public Guid fmtid;
        public int pid;
    }

    [StructLayout(LayoutKind.Explicit)]
    internal struct PropVariant
    {
        [FieldOffset(0)] public short vt;
        [FieldOffset(8)] public IntPtr pwszVal;
        [FieldOffset(8)] public uint uintVal;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct WAVEFORMATEX
    {
        public short wFormatTag;
        public short nChannels;
        public int nSamplesPerSec;
        public int nAvgBytesPerSec;
        public short nBlockAlign;
        public short wBitsPerSample;
        public short cbSize;
    }

    [Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioClient
    {
        [PreserveSig] int Initialize(int shareMode, uint streamFlags, long hnsBufferDuration, long hnsPeriodicity, IntPtr pFormat, IntPtr AudioSessionGuid);
        [PreserveSig] int GetBufferSize(out uint pNumBufferFrames);
        [PreserveSig] int GetStreamLatency(out long phnsLatency);
        [PreserveSig] int GetCurrentPadding(out uint pNumPaddingFrames);
        [PreserveSig] int IsFormatSupported(int shareMode, IntPtr pFormat, out IntPtr ppClosestMatch);
        [PreserveSig] int GetMixFormat(out IntPtr ppDeviceFormat);
        [PreserveSig] int GetDevicePeriod(out long phnsDefaultDevicePeriod, out long phnsMinimumDevicePeriod);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr eventHandle);
        [PreserveSig] int GetService(ref Guid riid, [MarshalAs(UnmanagedType.IUnknown)] out object ppv);
    }

    [Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioCaptureClient
    {
        [PreserveSig] int GetBuffer(out IntPtr ppData, out uint pNumFramesToRead, out int pdwFlags, out ulong pu64DevicePosition, out ulong pu64QPCPosition);
        [PreserveSig] int ReleaseBuffer(uint numFramesRead);
        [PreserveSig] int GetNextPacketSize(out uint pNumFramesInNextPacket);
    }

    [Guid("F294ACFC-3146-4483-A7BF-ADDCA7C260E2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioRenderClient
    {
        [PreserveSig] int GetBuffer(uint numFramesRequested, out IntPtr ppData);
        [PreserveSig] int ReleaseBuffer(uint numFramesWritten, int dwFlags);
    }

    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioEndpointVolume
    {
        [PreserveSig] int RegisterControlChangeNotify(IntPtr pNotify);
        [PreserveSig] int UnregisterControlChangeNotify(IntPtr pNotify);
        [PreserveSig] int GetChannelCount(out uint pnChannelCount);
        [PreserveSig] int SetMasterVolumeLevel(float fLevelDB, IntPtr pguidEventContext);
        [PreserveSig] int SetMasterVolumeLevelScalar(float fLevel, IntPtr pguidEventContext);
        [PreserveSig] int GetMasterVolumeLevel(out float pfLevelDB);
        [PreserveSig] int GetMasterVolumeLevelScalar(out float pfLevel);
        [PreserveSig] int SetChannelVolumeLevel(uint nChannel, float fLevelDB, IntPtr pguidEventContext);
        [PreserveSig] int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, IntPtr pguidEventContext);
        [PreserveSig] int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        [PreserveSig] int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, IntPtr pguidEventContext);
        [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    class Program
    {
        static Guid IID_IAudioClient = new Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2");
        static Guid IID_IAudioCaptureClient = new Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317");
        static Guid IID_IAudioRenderClient = new Guid("F294ACFC-3146-4483-A7BF-ADDCA7C260E2");
        static Guid IID_IAudioEndpointVolume = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");

        const uint AUDCLNT_STREAMFLAGS_LOOPBACK = 0x00020000;
        const uint AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM = 0x80000000;
        const uint AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY = 0x08000000;
        const int AUDCLNT_BUFFERFLAGS_SILENT = 0x2;

        [DllImport("kernel32.dll", EntryPoint = "RtlMoveMemory")]
        static extern void CopyMemory(IntPtr dest, IntPtr src, uint count);

        class TargetRenderer
        {
            public string Id;
            public string Name;
            public IAudioClient Client;
            public IAudioRenderClient RenderClient;
            public IAudioEndpointVolume EndpointVolume;
            public volatile float Volume = 1.0f;
            public volatile bool IsMuted = false;
        }

        static volatile bool isRunning = true;
        static List<TargetRenderer> targets = new List<TargetRenderer>();

        static void Main(string[] args)
        {
            try
            {
                Console.OutputEncoding = Encoding.UTF8;
            }
            catch {}

            var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();

            // 1. List Mode
            if (args.Length > 0 && args[0] == "--list")
            {
                PrintDeviceList(enumerator);
                return;
            }

            // 2. Test Chime Mode: --chime "{deviceIdOrName}"
            if (args.Length >= 2 && args[0] == "--chime")
            {
                PlayTestTone(enumerator, args[1]);
                return;
            }

            // 3. Standalone Volume Mode: --set-volume "{deviceIdOrName}" <0-100>
            if (args.Length >= 3 && args[0] == "--set-volume")
            {
                float v;
                if (float.TryParse(args[2], NumberStyles.Float, CultureInfo.InvariantCulture, out v))
                {
                    SetEndpointVolume(enumerator, args[1], v / 100f);
                }
                return;
            }

            // 4. Standalone Mute Mode: --set-mute "{deviceIdOrName}" <0|1>
            if (args.Length >= 3 && args[0] == "--set-mute")
            {
                bool m = (args[2] == "1" || args[2].ToLower() == "true");
                SetEndpointMute(enumerator, args[1], m);
                return;
            }

            // 5. Stream Mode: --stream "{deviceId1}" "{deviceId2}" ...
            if (args.Length >= 2 && args[0] == "--stream")
            {
                List<string> targetIds = new List<string>();
                for (int i = 1; i < args.Length; i++)
                {
                    if (!string.IsNullOrEmpty(args[i])) targetIds.Add(args[i]);
                }
                RunStreamBridge(enumerator, targetIds);
                return;
            }

            Console.WriteLine("Usage: AudioBridge.exe --list | --chime <target> | --set-volume <target> <0-100> | --set-mute <target> <0|1> | --stream <target1> [target2...]");
        }

        static string GetDeviceFriendlyName(IMMDevice dev)
        {
            try
            {
                var pkey = new PropertyKey { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 2 };
                IPropertyStore store;
                dev.OpenPropertyStore(0, out store);
                PropVariant pv;
                store.GetValue(ref pkey, out pv);
                return Marshal.PtrToStringUni(pv.pwszVal) ?? "";
            }
            catch
            {
                return "";
            }
        }

        static int GetDeviceFormFactor(IMMDevice dev)
        {
            try
            {
                var pkey = new PropertyKey { fmtid = new Guid("1da5d803-d492-4edd-8c23-e0c0ffee7f0e"), pid = 0 };
                IPropertyStore store;
                dev.OpenPropertyStore(0, out store);
                PropVariant pv;
                store.GetValue(ref pkey, out pv);
                if (pv.vt == 19 || pv.vt == 3)
                {
                    return (int)pv.uintVal;
                }
                return 10;
            }
            catch
            {
                return 10;
            }
        }

        static string GetDeviceInterfaceName(IMMDevice dev)
        {
            try
            {
                var pkey = new PropertyKey { fmtid = new Guid("026e516e-b814-414b-83cd-856d6fef4822"), pid = 2 };
                IPropertyStore store;
                dev.OpenPropertyStore(0, out store);
                PropVariant pv;
                store.GetValue(ref pkey, out pv);
                if (pv.vt == 31 && pv.pwszVal != IntPtr.Zero)
                {
                    return Marshal.PtrToStringUni(pv.pwszVal) ?? "";
                }
                return "";
            }
            catch
            {
                return "";
            }
        }

        static IMMDevice FindDevice(IMMDeviceEnumerator enumerator, string query)
        {
            if (string.IsNullOrEmpty(query) || query.ToLower() == "default")
            {
                IMMDevice defDev;
                enumerator.GetDefaultAudioEndpoint(0, 0, out defDev);
                return defDev;
            }

            try
            {
                IMMDevice dev;
                int hr = enumerator.GetDevice(query, out dev);
                if (hr == 0 && dev != null) return dev;
            }
            catch {}

            // Fallback: search by name or ID substring
            try
            {
                IMMDeviceCollection col;
                enumerator.EnumAudioEndpoints(0, 1, out col);
                int count;
                col.GetCount(out count);

                string qLower = query.ToLower();
                for (int i = 0; i < count; i++)
                {
                    IMMDevice d;
                    col.Item(i, out d);
                    string id;
                    d.GetId(out id);
                    if (id.ToLower() == qLower) return d;

                    string name = GetDeviceFriendlyName(d);
                    string nLower = name.ToLower();

                    if (nLower == qLower || nLower.Contains(qLower) || qLower.Contains(nLower))
                    {
                        return d;
                    }
                }
            }
            catch {}

            return null;
        }

        static void SetEndpointVolume(IMMDeviceEnumerator enumerator, string query, float volRatio)
        {
            try
            {
                IMMDevice dev = FindDevice(enumerator, query);
                if (dev != null)
                {
                    object obj;
                    dev.Activate(ref IID_IAudioEndpointVolume, 1, IntPtr.Zero, out obj);
                    var epv = (IAudioEndpointVolume)obj;
                    epv.SetMasterVolumeLevelScalar(Math.Max(0f, Math.Min(1f, volRatio)), IntPtr.Zero);
                    Console.WriteLine("OK_VOL");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine("ERROR_VOL: " + ex.Message);
            }
        }

        static void SetEndpointMute(IMMDeviceEnumerator enumerator, string query, bool mute)
        {
            try
            {
                IMMDevice dev = FindDevice(enumerator, query);
                if (dev != null)
                {
                    object obj;
                    dev.Activate(ref IID_IAudioEndpointVolume, 1, IntPtr.Zero, out obj);
                    var epv = (IAudioEndpointVolume)obj;
                    epv.SetMute(mute, IntPtr.Zero);
                    Console.WriteLine("OK_MUTE");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine("ERROR_MUTE: " + ex.Message);
            }
        }

        static string EscapeJson(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", "\\r").Replace("\n", "\\n").Replace("\t", "\\t");
        }

        static void PrintDeviceList(IMMDeviceEnumerator enumerator)
        {
            IMMDeviceCollection col;
            enumerator.EnumAudioEndpoints(0, 1, out col);
            int count;
            col.GetCount(out count);

            IMMDevice defDev = null;
            string defId = "";
            try {
                enumerator.GetDefaultAudioEndpoint(0, 0, out defDev);
                defDev.GetId(out defId);
            } catch {}

            Console.WriteLine("[");
            bool first = true;
            for (int i = 0; i < count; i++)
            {
                try
                {
                    IMMDevice d;
                    col.Item(i, out d);
                    string id;
                    d.GetId(out id);
                    string name = GetDeviceFriendlyName(d);
                    if (string.IsNullOrEmpty(name)) name = "Ses Çıkışı";
                    int formFactor = GetDeviceFormFactor(d);
                    string interfaceName = GetDeviceInterfaceName(d);
                    bool isDef = (!string.IsNullOrEmpty(defId) && id == defId);

                    float vol = 1.0f;
                    bool isMuted = false;
                    try
                    {
                        object objEpv;
                        d.Activate(ref IID_IAudioEndpointVolume, 1, IntPtr.Zero, out objEpv);
                        var epv = (IAudioEndpointVolume)objEpv;
                        epv.GetMasterVolumeLevelScalar(out vol);
                        epv.GetMute(out isMuted);
                    }
                    catch {}

                    if (!first) Console.WriteLine(",");
                    first = false;
                    Console.Write(string.Format(CultureInfo.InvariantCulture, "  {{\"id\": \"{0}\", \"name\": \"{1}\", \"isDefault\": {2}, \"volume\": {3}, \"isMuted\": {4}, \"formFactor\": {5}, \"interfaceName\": \"{6}\"}}",
                        EscapeJson(id),
                        EscapeJson(name),
                        isDef ? "true" : "false",
                        (int)Math.Round(vol * 100),
                        isMuted ? "true" : "false",
                        formFactor,
                        EscapeJson(interfaceName)));
                }
                catch {}
            }
            Console.WriteLine("\n]");
        }

        static void PlayTestTone(IMMDeviceEnumerator enumerator, string deviceId)
        {
            IntPtr pFormat = IntPtr.Zero;
            try
            {
                IMMDevice dev = FindDevice(enumerator, deviceId);
                if (dev == null)
                {
                    Console.WriteLine("ERROR: Device not found: " + deviceId);
                    return;
                }

                object obj;
                dev.Activate(ref IID_IAudioClient, 1, IntPtr.Zero, out obj);
                var client = (IAudioClient)obj;

                int hrFmt = client.GetMixFormat(out pFormat);
                if (hrFmt != 0 || pFormat == IntPtr.Zero)
                {
                    Console.WriteLine("ERROR_FMT: " + hrFmt);
                    return;
                }
                var wf = (WAVEFORMATEX)Marshal.PtrToStructure(pFormat, typeof(WAVEFORMATEX));

                long hnsBuffer = 10000000; // 1 sec
                int hrInit = client.Initialize(0, 0, hnsBuffer, 0, pFormat, IntPtr.Zero);
                if (hrInit != 0)
                {
                    Console.WriteLine("ERROR_INIT: " + hrInit);
                    return;
                }

                object objRend;
                client.GetService(ref IID_IAudioRenderClient, out objRend);
                var render = (IAudioRenderClient)objRend;

                int sampleRate = wf.nSamplesPerSec;
                int channels = wf.nChannels;
                uint bufFrames = 0;
                client.GetBufferSize(out bufFrames);
                int totalFrames = (int)Math.Min((uint)(sampleRate * 0.7), bufFrames);
                if (totalFrames <= 0)
                {
                    Console.WriteLine("ERROR: Empty audio buffer");
                    return;
                }

                IntPtr pData;
                int hrBuf = render.GetBuffer((uint)totalFrames, out pData);
                if (hrBuf != 0 || pData == IntPtr.Zero)
                {
                    Console.WriteLine("ERROR_BUF: " + hrBuf);
                    return;
                }

                if (wf.wBitsPerSample == 32)
                {
                    unsafe
                    {
                        float* samples = (float*)pData;
                        for (int f = 0; f < totalFrames; f++)
                        {
                            double t = (double)f / sampleRate;
                            double freq = 523.25;
                            if (t > 0.36) freq = 783.99;
                            else if (t > 0.18) freq = 659.25;

                            double env = Math.Exp(-t * 4.0);
                            float val = (float)(Math.Sin(2.0 * Math.PI * freq * t) * env * 0.25);

                            for (int c = 0; c < channels; c++)
                            {
                                *samples++ = val;
                            }
                        }
                    }
                }
                else if (wf.wBitsPerSample == 16)
                {
                    unsafe
                    {
                        short* samples = (short*)pData;
                        for (int f = 0; f < totalFrames; f++)
                        {
                            double t = (double)f / sampleRate;
                            double freq = 523.25;
                            if (t > 0.36) freq = 783.99;
                            else if (t > 0.18) freq = 659.25;

                            double env = Math.Exp(-t * 4.0);
                            short val = (short)(Math.Sin(2.0 * Math.PI * freq * t) * env * 0.25 * 32767.0);

                            for (int c = 0; c < channels; c++)
                            {
                                *samples++ = val;
                            }
                        }
                    }
                }
                else
                {
                    render.ReleaseBuffer((uint)totalFrames, AUDCLNT_BUFFERFLAGS_SILENT);
                    Console.WriteLine("ERROR_UNSUPPORTED_FORMAT: " + wf.wBitsPerSample);
                    return;
                }

                render.ReleaseBuffer((uint)totalFrames, 0);
                client.Start();
                int sleepMs = Math.Max(100, (int)Math.Ceiling((double)totalFrames * 1000.0 / Math.Max(1, sampleRate)) + 50);
                Thread.Sleep(sleepMs);
                client.Stop();
                Console.WriteLine("CHIME_OK");
            }
            catch (Exception ex)
            {
                Console.WriteLine("ERROR: " + ex.Message);
            }
            finally
            {
                if (pFormat != IntPtr.Zero)
                {
                    try { Marshal.FreeCoTaskMem(pFormat); } catch {}
                }
            }
        }

        static bool IsMatchTarget(TargetRenderer t, string query)
        {
            if (string.IsNullOrEmpty(query)) return false;
            string q = query.ToLower();
            if (!string.IsNullOrEmpty(t.Id) && t.Id.ToLower() == q) return true;
            if (!string.IsNullOrEmpty(t.Name))
            {
                string tn = t.Name.ToLower();
                if (tn == q || tn.Contains(q) || q.Contains(tn)) return true;
            }
            return false;
        }

        static void RunStreamBridge(IMMDeviceEnumerator enumerator, List<string> targetIds)
        {
            try
            {
                // Capture from default audio output
                IMMDevice defDev;
                enumerator.GetDefaultAudioEndpoint(0, 0, out defDev);
                if (defDev == null)
                {
                    Console.WriteLine("FATAL_ERROR: No default audio endpoint found.");
                    return;
                }
                string defId = "";
                defDev.GetId(out defId);
                string defName = GetDeviceFriendlyName(defDev);

                IAudioEndpointVolume defaultEndpointVolume = null;
                try
                {
                    object objDefEpv;
                    defDev.Activate(ref IID_IAudioEndpointVolume, 1, IntPtr.Zero, out objDefEpv);
                    defaultEndpointVolume = (IAudioEndpointVolume)objDefEpv;
                }
                catch {}

                object objCapClient;
                defDev.Activate(ref IID_IAudioClient, 1, IntPtr.Zero, out objCapClient);
                var captureClient = (IAudioClient)objCapClient;

                IntPtr pCapFormat;
                captureClient.GetMixFormat(out pCapFormat);
                var wfCap = (WAVEFORMATEX)Marshal.PtrToStructure(pCapFormat, typeof(WAVEFORMATEX));

                long hnsBuffer = 1000000; // 100ms
                int hrCap = captureClient.Initialize(0, AUDCLNT_STREAMFLAGS_LOOPBACK, hnsBuffer, 0, pCapFormat, IntPtr.Zero);
                if (hrCap != 0)
                {
                    Console.WriteLine("FATAL_ERROR: Loopback capture init failed (hr=" + hrCap + ")");
                    return;
                }

                object objCapService = null;
                int hrCapService = captureClient.GetService(ref IID_IAudioCaptureClient, out objCapService);
                if (hrCapService != 0 || objCapService == null)
                {
                    Console.WriteLine("FATAL_ERROR: GetService(IAudioCaptureClient) failed hr=0x" + hrCapService.ToString("X"));
                    return;
                }
                var capture = (IAudioCaptureClient)objCapService;

                // Initialize targets
                var addedIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var tid in targetIds)
                {
                    try
                    {
                        IMMDevice tdev = FindDevice(enumerator, tid);
                        if (tdev == null)
                        {
                            Console.WriteLine("WARN_INIT_TARGET: Device not found: " + tid);
                            continue;
                        }

                        string tName = GetDeviceFriendlyName(tdev);
                        string realId;
                        tdev.GetId(out realId);

                        if (!string.IsNullOrEmpty(defId) && string.Equals(realId, defId, StringComparison.OrdinalIgnoreCase))
                        {
                            Console.WriteLine("WARN_INIT_TARGET: Skipping default device to prevent feedback loop");
                            continue;
                        }
                        if (!addedIds.Add(realId))
                        {
                            continue;
                        }

                        IAudioEndpointVolume tEpv = null;
                        try
                        {
                            object objTEpv;
                            tdev.Activate(ref IID_IAudioEndpointVolume, 1, IntPtr.Zero, out objTEpv);
                            tEpv = (IAudioEndpointVolume)objTEpv;
                        }
                        catch {}

                        object objRendClient;
                        tdev.Activate(ref IID_IAudioClient, 1, IntPtr.Zero, out objRendClient);
                        var rc = (IAudioClient)objRendClient;

                        int hrRend = rc.Initialize(0, AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, hnsBuffer, 0, pCapFormat, IntPtr.Zero);
                        if (hrRend != 0)
                        {
                            hrRend = rc.Initialize(0, 0, hnsBuffer, 0, pCapFormat, IntPtr.Zero);
                        }

                        if (hrRend != 0)
                        {
                            Console.WriteLine("WARN_INIT_TARGET: " + tid + " - init failed hr=" + hrRend);
                            continue;
                        }

                        object objRendService;
                        rc.GetService(ref IID_IAudioRenderClient, out objRendService);
                        var rService = (IAudioRenderClient)objRendService;

                        rc.Start();
                        targets.Add(new TargetRenderer { 
                            Id = realId, 
                            Name = tName, 
                            Client = rc, 
                            RenderClient = rService,
                            EndpointVolume = tEpv
                        });
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine("WARN_INIT_TARGET: " + tid + " - " + ex.Message);
                    }
                }

                if (targets.Count == 0)
                {
                    Console.WriteLine("FATAL_ERROR: No valid target audio devices could be initialized.");
                    return;
                }

                captureClient.Start();
                Console.WriteLine("STATUS: RUNNING");

                // Start background thread for stdin commands
                new Thread(() =>
                {
                    string line;
                    while ((line = Console.ReadLine()) != null)
                    {
                        line = line.Trim();
                        if (line == "STOP" || line == "QUIT")
                        {
                            isRunning = false;
                            break;
                        }

                        int firstSpace = line.IndexOf(' ');
                        int lastSpace = line.LastIndexOf(' ');
                        if (firstSpace > 0 && lastSpace > firstSpace)
                        {
                            string cmd = line.Substring(0, firstSpace).ToUpperInvariant();
                            string targetQuery = line.Substring(firstSpace + 1, lastSpace - (firstSpace + 1)).Trim();
                            string valStr = line.Substring(lastSpace + 1).Trim();

                            bool isDefaultTarget = (targetQuery.ToLower() == "default" ||
                                                   (!string.IsNullOrEmpty(defName) && targetQuery.ToLower().Contains(defName.ToLower())) ||
                                                   (!string.IsNullOrEmpty(defId) && targetQuery.ToLower() == defId.ToLower()) ||
                                                   targetQuery.ToLower().Contains("varsayılan"));

                            if (cmd == "VOL")
                            {
                                float v;
                                if (float.TryParse(valStr, NumberStyles.Float, CultureInfo.InvariantCulture, out v))
                                {
                                    float volRatio = Math.Max(0f, Math.Min(1f, v / 100f));
                                    if (isDefaultTarget && defaultEndpointVolume != null)
                                    {
                                        try { defaultEndpointVolume.SetMasterVolumeLevelScalar(volRatio, IntPtr.Zero); } catch {}
                                    }

                                    foreach (var t in targets)
                                    {
                                        if (IsMatchTarget(t, targetQuery))
                                        {
                                            if (t.EndpointVolume != null)
                                            {
                                                // Hardware endpoint volume handles attenuation; keep PCM gain at 1.0 to avoid quadratic double-attenuation
                                                t.Volume = 1.0f;
                                                try { t.EndpointVolume.SetMasterVolumeLevelScalar(volRatio, IntPtr.Zero); } catch {}
                                            }
                                            else
                                            {
                                                t.Volume = volRatio;
                                            }
                                        }
                                    }
                                }
                            }
                            else if (cmd == "MUTE")
                            {
                                int m;
                                if (int.TryParse(valStr, out m))
                                {
                                    bool muteState = (m != 0);
                                    if (isDefaultTarget && defaultEndpointVolume != null)
                                    {
                                        try { defaultEndpointVolume.SetMute(muteState, IntPtr.Zero); } catch {}
                                    }

                                    foreach (var t in targets)
                                    {
                                        if (IsMatchTarget(t, targetQuery))
                                        {
                                            t.IsMuted = muteState;
                                            if (t.EndpointVolume != null)
                                            {
                                                try { t.EndpointVolume.SetMute(muteState, IntPtr.Zero); } catch {}
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    isRunning = false;
                }) { IsBackground = true }.Start();

                uint blockAlign = (uint)wfCap.nBlockAlign;

                while (isRunning)
                {
                    uint numFramesInPacket;
                    capture.GetNextPacketSize(out numFramesInPacket);

                    while (numFramesInPacket > 0)
                    {
                        IntPtr pData;
                        uint numFramesToRead;
                        int flags;
                        ulong devPos, qpcPos;

                        int hr = capture.GetBuffer(out pData, out numFramesToRead, out flags, out devPos, out qpcPos);
                        if (hr != 0 || numFramesToRead == 0) break;

                        uint bytes = numFramesToRead * blockAlign;
                        bool isSilent = (flags & AUDCLNT_BUFFERFLAGS_SILENT) != 0;

                        foreach (var target in targets)
                        {
                            try
                            {
                                IntPtr pRenderBuffer;
                                int hrGetBuf = target.RenderClient.GetBuffer(numFramesToRead, out pRenderBuffer);
                                if (hrGetBuf != 0 || pRenderBuffer == IntPtr.Zero) continue;

                                if (isSilent || target.IsMuted || target.Volume <= 0.001f)
                                {
                                    target.RenderClient.ReleaseBuffer(numFramesToRead, AUDCLNT_BUFFERFLAGS_SILENT);
                                }
                                else if (target.Volume >= 0.999f)
                                {
                                    CopyMemory(pRenderBuffer, pData, bytes);
                                    target.RenderClient.ReleaseBuffer(numFramesToRead, 0);
                                }
                                else
                                {
                                    if (wfCap.wBitsPerSample == 32)
                                    {
                                        unsafe
                                        {
                                            float* src = (float*)pData;
                                            float* dst = (float*)pRenderBuffer;
                                            int sampleCount = (int)(numFramesToRead * wfCap.nChannels);
                                            float vol = target.Volume;
                                            for (int s = 0; s < sampleCount; s++)
                                            {
                                                dst[s] = src[s] * vol;
                                            }
                                        }
                                    }
                                    else if (wfCap.wBitsPerSample == 16)
                                    {
                                        unsafe
                                        {
                                            short* src = (short*)pData;
                                            short* dst = (short*)pRenderBuffer;
                                            int sampleCount = (int)(numFramesToRead * wfCap.nChannels);
                                            float vol = target.Volume;
                                            for (int s = 0; s < sampleCount; s++)
                                            {
                                                dst[s] = (short)(src[s] * vol);
                                            }
                                        }
                                    }
                                    else
                                    {
                                        CopyMemory(pRenderBuffer, pData, bytes);
                                    }
                                    target.RenderClient.ReleaseBuffer(numFramesToRead, 0);
                                }
                            }
                            catch { }
                        }

                        capture.ReleaseBuffer(numFramesToRead);
                        capture.GetNextPacketSize(out numFramesInPacket);
                    }

                    Thread.Sleep(5);
                }

                captureClient.Stop();
                foreach (var t in targets)
                {
                    try { t.Client.Stop(); } catch { }
                }
                if (pCapFormat != IntPtr.Zero)
                {
                    try { Marshal.FreeCoTaskMem(pCapFormat); } catch { }
                }
                Console.WriteLine("STATUS: STOPPED");
            }
            catch (Exception ex)
            {
                Console.WriteLine("FATAL_ERROR: " + ex.ToString());
            }
        }
    }
}
