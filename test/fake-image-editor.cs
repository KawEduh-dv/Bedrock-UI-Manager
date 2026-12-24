// Editor de imagens de mentira, um .exe de verdade para os testes do editor externo.
// Lê <exe>.cfg (linhas chave=valor): mode, source, delay. Grava em <exe>.log o que recebeu.
// Modos: direct (sobrescreve), atomic (temporário e troca), replace (File.Replace com .bak).
using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;

class Program {
  static string log;
  static void Log(string text) {
    File.AppendAllText(log, DateTime.Now.ToString("HH:mm:ss.fff") + " " + text + "\r\n", Encoding.UTF8);
  }
  static int Main(string[] args) {
    string exe = Assembly.GetExecutingAssembly().Location;
    log = exe + ".log";
    Dictionary<string, string> config = new Dictionary<string, string>();
    foreach (string line in File.ReadAllLines(exe + ".cfg", Encoding.UTF8)) {
      int at = line.IndexOf('=');
      if (at > 0) config[line.Substring(0, at)] = line.Substring(at + 1);
    }
    Log("abriu|" + args.Length + "|" + string.Join("|", args));
    if (args.Length != 1) return 2;
    string target = args[0];
    if (!File.Exists(target)) {
      Log("sem arquivo");
      return 3;
    }
    byte[] bytes = File.ReadAllBytes(config["source"]);
    Thread.Sleep(int.Parse(config["delay"]));
    string mode = config["mode"];
    try {
      if (mode == "direct") File.WriteAllBytes(target, bytes);
      else if (mode == "atomic") {
        string temporary = target + ".tmp~";
        File.WriteAllBytes(temporary, bytes);
        File.Delete(target);
        File.Move(temporary, target);
      } else if (mode == "replace") {
        string temporary = target + ".new~";
        File.WriteAllBytes(temporary, bytes);
        File.Replace(temporary, target, target + ".bak~");
      } else throw new Exception("modo desconhecido");
    } catch (Exception error) {
      Log("falhou|" + mode + "|" + error.Message);
      return 4;
    }
    Log("salvou|" + mode + "|" + bytes.Length);
    return 0;
  }
}
