// Texts for a file opened read-only because its content could not be written back
// byte for byte (see text-encoding.cjs). They stay here so model and interface agree.
export const textLock = {
  status: 'Somente leitura · arquivo fora de UTF-8 e UTF-16 · use Exportar cópia',
  detail:
    'Aberto como somente leitura: este arquivo não está em UTF-8 nem em UTF-16, então alguns caracteres podem aparecer trocados e nada será gravado por cima dele. Use Exportar cópia para criar uma versão em UTF-8 e confira os acentos na cópia.',
  edit: 'Este arquivo está como somente leitura porque não está em UTF-8 nem em UTF-16. Use Exportar cópia e edite a cópia.',
};
// Why Save original is off for a document that nothing may write over.
export const protectedOriginal =
  'Indisponível: este arquivo é uma referência protegida. Use Salvar para criar uma cópia editável.';
// The save itself worked: only the previous version kept in the .bak is out of date.
export const backupWarning =
  'Salvo, mas a cópia de segurança .bak não foi atualizada. Confira se o arquivo .bak está aberto em outro programa.';
