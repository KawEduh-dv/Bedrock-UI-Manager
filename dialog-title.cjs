// app.setName mantém a pasta de dados com o nome antigo (D27), e o Windows usa esse mesmo nome na barra de todo
// diálogo sem título: a pessoa via bedrock-ui-studio ao fechar com alterações. Fica aqui, e não em cada
// chamada, para diálogo novo já nascer certo.
const productTitle = 'Bedrock UI Manager';

function titleMessageBoxes(dialog) {
  for (const name of ['showMessageBox', 'showMessageBoxSync']) {
    const show = dialog[name];
    dialog[name] = (...args) => {
      const options = args.pop();
      return show.call(dialog, ...args, { title: productTitle, ...options });
    };
  }
}

module.exports = { titleMessageBoxes };
