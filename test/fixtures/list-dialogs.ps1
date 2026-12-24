param([uint32]$ProcessId)
# Título das janelas de diálogo do Windows (classe #32770) do processo pedido, uma por linha.
Add-Type @"
using System;using System.Text;using System.Runtime.InteropServices;using System.Collections.Generic;
public class DialogWindows{
 delegate bool EnumProc(IntPtr window,IntPtr data);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback,IntPtr data);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window,StringBuilder text,int size);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,StringBuilder text,int size);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
 public static List<string> Of(uint target){
  var rows=new List<string>();
  EnumWindows((window,data)=>{
   uint process;GetWindowThreadProcessId(window,out process);
   var name=new StringBuilder(300);GetClassName(window,name,300);
   if(process==target&&name.ToString()=="#32770"){var title=new StringBuilder(300);GetWindowText(window,title,300);rows.Add(title.ToString());}
   return true;
  },IntPtr.Zero);
  return rows;
 }
}
"@
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[DialogWindows]::Of($ProcessId) | ForEach-Object { $_ }
