/* ── Smart garden sign-up: languages and validation ──
   Used by smart-garden/. English page text lives in that HTML; each key here
   matches a data-i18n there. `en` holds only the messages the HTML has no
   place for. Sending is wireFormspreeForm() in main.js. */
const GARDEN_TEXT = {
  en: {
    sending: 'Sending…',
    failed: "Sorry, that didn't send. Your answers are still here. Please try again in a moment, or email info@grow-ct.org.",
    needAnswer: 'Please answer this question.',
    badEmail: 'Please enter a full email address, like name@example.com.',
    badPhone: 'Please enter a phone number with area code.',
    badZip: 'Please enter a 5-digit ZIP code.',
    badNumber: 'Please enter a whole number from 1 to 30.',
  },

  es: {
    back: 'Volver a Grow CT',
    title: 'Inscripción para el jardín inteligente de GrowCT',
    intro1: 'Estamos trabajando para regalar 50 jardines inteligentes (con luz de cultivo y riego incorporado) para julio de 2027. La cantidad es limitada, así que inscribirse no garantiza recibir uno. Damos prioridad a los hogares con mayor necesidad.',
    intro2: 'Sus respuestas son privadas y solo se usan para elegir a los beneficiarios y comunicarnos con ellos. Debe tener 18 años o más para inscribirse.',
    about: 'Sobre usted (obligatorio)',
    name: 'Nombre completo',
    contactHint: 'Denos un correo electrónico, un número de teléfono o ambos, y elija el que prefiera.',
    email: 'Correo electrónico',
    phone: 'Teléfono',
    prefer: '¿Cuál prefiere?',
    street: 'Dirección (calle y número)',
    town: 'Ciudad o pueblo',
    zip: 'Código postal (ZIP)',
    adult: '¿Tiene 18 años o más?',
    adultNote: 'Debe tener 18 años o más para inscribirse. Pídale a un adulto de su hogar que llene este formulario.',
    yes: 'Sí',
    no: 'No',
    household: 'Su hogar',
    people: '¿Cuántas personas viven en su hogar?',
    benefits: '¿Alguien en su hogar recibe SNAP, WIC, comidas escolares gratis o a precio reducido, o Medicaid/HUSKY?',
    skip: 'Prefiero no responder',
    access: 'En los últimos 12 meses, ¿ha sido difícil pagar o conseguir alimentos frescos?',
    often: 'A menudo',
    sometimes: 'A veces',
    never: 'Nunca',
    referral: '¿Lo refirió alguna organización? ¿Cuál?',
    garden: 'Su jardín',
    spot: '¿Tiene un lugar dentro de su casa, cerca de un enchufe, para ponerlo?',
    unsure: 'No estoy seguro/a',
    cook: '¿Qué cocina con más frecuencia?',
    greens: '¿Qué hierbas o verduras de hoja usaría?',
    care: '¿Le pondrá agua y alimento para plantas cuando haga falta?',
    needHelp: 'Necesitaría ayuda',
    tips: '¿Cómo quiere recibir consejos de cuidado?',
    tipsText: 'Mensaje de texto',
    tipsPrint: 'Impresos',
    consent: 'Consentimiento (obligatorio)',
    consentText: 'GrowCT puede comunicarse conmigo sobre mi solicitud y para saber cómo va mi jardín.',
    submit: 'Inscribirme',
    thanks: 'Gracias. Recibimos su inscripción.',
    thanksMore: 'Nos comunicaremos con usted si es elegido/a o si tenemos alguna pregunta.',
    rights: 'Todos los derechos reservados.',
    sending: 'Enviando…',
    failed: 'Lo sentimos, no se pudo enviar. Sus respuestas siguen aquí. Inténtelo de nuevo en un momento o escriba a info@grow-ct.org.',
    needAnswer: 'Por favor, responda esta pregunta.',
    badEmail: 'Escriba un correo electrónico completo, como nombre@example.com.',
    badPhone: 'Escriba un número de teléfono con código de área.',
    badZip: 'Escriba un código postal de 5 dígitos.',
    badNumber: 'Escriba un número entero del 1 al 30.',
  },

  pt: {
    back: 'Voltar para Grow CT',
    title: 'Inscrição para a horta inteligente da GrowCT',
    intro1: 'Estamos trabalhando para doar 50 hortas inteligentes (com luz de cultivo e rega embutida) até julho de 2027. A quantidade é limitada, por isso a inscrição não garante o recebimento de uma. Damos prioridade às famílias com maior necessidade.',
    intro2: 'Suas respostas são privadas e usadas apenas para escolher os beneficiários e entrar em contato com eles. É preciso ter 18 anos ou mais para se inscrever.',
    about: 'Sobre você (obrigatório)',
    name: 'Nome completo',
    contactHint: 'Informe um e-mail, um número de telefone ou ambos e escolha o que você prefere.',
    email: 'E-mail',
    phone: 'Telefone',
    prefer: 'Qual você prefere?',
    street: 'Endereço (rua e número)',
    town: 'Cidade',
    zip: 'Código postal (ZIP)',
    adult: 'Você tem 18 anos ou mais?',
    adultNote: 'É preciso ter 18 anos ou mais para se inscrever. Peça a um adulto da sua casa para preencher este formulário.',
    yes: 'Sim',
    no: 'Não',
    household: 'Sua casa',
    people: 'Quantas pessoas moram na sua casa?',
    benefits: 'Alguém na sua casa recebe SNAP, WIC, refeições escolares gratuitas ou com preço reduzido, ou Medicaid/HUSKY?',
    skip: 'Prefiro não responder',
    access: 'Nos últimos 12 meses, foi difícil pagar ou conseguir alimentos frescos?',
    often: 'Muitas vezes',
    sometimes: 'Às vezes',
    never: 'Nunca',
    referral: 'Alguma organização indicou você? Qual?',
    garden: 'Sua horta',
    spot: 'Você tem um lugar dentro de casa, perto de uma tomada, para colocá-la?',
    unsure: 'Não tenho certeza',
    cook: 'O que você cozinha com mais frequência?',
    greens: 'Quais ervas ou folhas verdes você usaria?',
    care: 'Você vai colocar água e nutrientes para plantas quando for necessário?',
    needHelp: 'Eu precisaria de ajuda',
    tips: 'Como você gostaria de receber dicas de cuidado?',
    tipsText: 'Mensagem de texto',
    tipsPrint: 'Impressas',
    consent: 'Consentimento (obrigatório)',
    consentText: 'A GrowCT pode entrar em contato comigo sobre meu pedido e para saber como está minha horta.',
    submit: 'Fazer inscrição',
    thanks: 'Obrigado. Recebemos sua inscrição.',
    thanksMore: 'Entraremos em contato se você for escolhido(a) ou se tivermos alguma pergunta.',
    rights: 'Todos os direitos reservados.',
    sending: 'Enviando…',
    failed: 'Desculpe, não foi possível enviar. Suas respostas continuam aqui. Tente de novo em instantes ou escreva para info@grow-ct.org.',
    needAnswer: 'Por favor, responda a esta pergunta.',
    badEmail: 'Digite um e-mail completo, como nome@example.com.',
    badPhone: 'Digite um número de telefone com código de área.',
    badZip: 'Digite um código postal de 5 dígitos.',
    badNumber: 'Digite um número inteiro de 1 a 30.',
  },
};

(function initGardenForm() {
  const form = document.getElementById('gardenForm');
  const tabsWrap = document.getElementById('langTabs');
  if (!form || !tabsWrap) return;

  const tabs = [...tabsWrap.querySelectorAll('.lang-tab')];
  const translated = [...document.querySelectorAll('[data-i18n]')];
  translated.forEach(el => { GARDEN_TEXT.en[el.dataset.i18n] = el.textContent; });

  let text = GARDEN_TEXT.en;

  /* The browser words its own validation messages in the browser's language,
     not the chosen tab's, so every message is replaced with ours. */
  function validate() {
    const preferred = form.elements.preferred_contact.value;
    form.elements.email.required = preferred === 'Email';
    form.elements.phone.required = preferred === 'Phone';

    const badFormat = {
      email: text.badEmail,
      phone: text.badPhone,
      zip: text.badZip,
      household_size: text.badNumber,
    };
    [...form.elements].filter(el => el.willValidate).forEach(el => {
      el.setCustomValidity('');
      if (!el.validity.valid) {
        el.setCustomValidity(el.validity.valueMissing ? text.needAnswer : badFormat[el.name]);
      }
    });

    const no = document.getElementById('garden-adult-no');
    if (no.checked) no.setCustomValidity(text.adultNote);
    document.getElementById('gardenAdultNote').hidden = !no.checked;
  }

  function setLanguage(lang) {
    const tab = tabs.find(t => t.dataset.lang === lang) || tabs[0];
    text = GARDEN_TEXT[tab.dataset.lang];
    translated.forEach(el => { el.textContent = text[el.dataset.i18n]; });
    tabs.forEach(t => t.setAttribute('aria-pressed', t === tab));
    document.documentElement.lang = tab.lang;
    document.title = `${text.title} — Grow CT`;
    document.getElementById('gardenLanguage').value =
      { en: 'English', es: 'Spanish', pt: 'Portuguese' }[tab.dataset.lang];
    form.dataset.sending = text.sending;
    form.dataset.error = text.failed;
    document.getElementById('gardenError').hidden = true;
    validate();
  }

  tabs.forEach(tab => tab.addEventListener('click', () => {
    setLanguage(tab.dataset.lang);
    history.replaceState(null, '', `#${tab.dataset.lang}`);
  }));
  const fromHash = () => setLanguage(window.location.hash.slice(1));
  window.addEventListener('hashchange', fromHash);

  form.addEventListener('input', validate);
  form.addEventListener('change', validate);

  /* Formspree checks the email field, so leave it out when it is blank. */
  form.addEventListener('formdata', e => {
    if (!e.formData.get('email')) e.formData.delete('email');
  });

  tabsWrap.hidden = false;
  fromHash();
})();
