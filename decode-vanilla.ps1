param([string]$GameRoot,[string]$SoundFile,[string]$Destination)
$ErrorActionPreference='Stop'
# Decode with the user's installed Minecraft runtime; no game DLL is distributed.
$dll=Join-Path $GameRoot 'fmod.dll'
$code=@'
using System;using System.IO;using System.Runtime.InteropServices;
public static class VanillaDecoder {
 [DllImport("DLL_PATH")] static extern int FMOD_System_Create(out IntPtr s,uint version);
 [DllImport("DLL_PATH")] static extern int FMOD_System_SetOutput(IntPtr s,int output);
 [DllImport("DLL_PATH")] static extern int FMOD_System_Init(IntPtr s,int channels,uint flags,IntPtr extra);
 [DllImport("DLL_PATH",CharSet=CharSet.Ansi)] static extern int FMOD_System_CreateSound(IntPtr s,string file,uint mode,IntPtr extra,out IntPtr sound);
 [DllImport("DLL_PATH")] static extern int FMOD_Sound_GetSubSound(IntPtr s,int index,out IntPtr sound);
 [DllImport("DLL_PATH")] static extern int FMOD_Sound_GetFormat(IntPtr s,out int type,out int format,out int channels,out int bits);
 [DllImport("DLL_PATH")] static extern int FMOD_Sound_GetDefaults(IntPtr s,out float frequency,out int priority);
 [DllImport("DLL_PATH")] static extern int FMOD_Sound_GetLength(IntPtr s,out uint length,uint unit);
 [DllImport("DLL_PATH")] static extern int FMOD_Sound_ReadData(IntPtr s,byte[] data,uint length,out uint read);
 [DllImport("DLL_PATH")] static extern int FMOD_System_Release(IntPtr s);
 static void Check(int r){if(r!=0)throw new Exception("FMOD: "+r);}
 public static void Decode(string input,string output){IntPtr system=IntPtr.Zero;Check(FMOD_System_Create(out system,0x20200));try{
 Check(FMOD_System_SetOutput(system,2));Check(FMOD_System_Init(system,1,0,IntPtr.Zero));IntPtr bank,sound;
 Check(FMOD_System_CreateSound(system,input,0x2000,IntPtr.Zero,out bank));Check(FMOD_Sound_GetSubSound(bank,0,out sound));
 int type,format,channels,bits,priority;float frequency;uint length,read;
 Check(FMOD_Sound_GetFormat(sound,out type,out format,out channels,out bits));Check(FMOD_Sound_GetDefaults(sound,out frequency,out priority));Check(FMOD_Sound_GetLength(sound,out length,2));
 if(format!=2||bits!=16||length==0||length>16777216)throw new Exception("Formato PCM vanilla não suportado.");
 byte[] data=new byte[length];Check(FMOD_Sound_ReadData(sound,data,length,out read));if(read!=length)throw new Exception("PCM incompleto.");
 using(var writer=new BinaryWriter(File.Create(output))){writer.Write(System.Text.Encoding.ASCII.GetBytes("RIFF"));writer.Write(36+length);writer.Write(System.Text.Encoding.ASCII.GetBytes("WAVEfmt "));writer.Write(16);writer.Write((short)1);writer.Write((short)channels);writer.Write((int)frequency);writer.Write((int)frequency*channels*bits/8);writer.Write((short)(channels*bits/8));writer.Write((short)bits);writer.Write(System.Text.Encoding.ASCII.GetBytes("data"));writer.Write(length);writer.Write(data);}
 }finally{if(system!=IntPtr.Zero)FMOD_System_Release(system);}}
}
'@
Add-Type -TypeDefinition $code.Replace('DLL_PATH',$dll.Replace('\','\\'))
[VanillaDecoder]::Decode($SoundFile,$Destination)
