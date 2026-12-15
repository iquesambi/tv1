import { conferirEntregas, processarFila } from '../src/fila-emails';

export default {
  // Manda os envios de formulário que ficaram pendentes (cota do Resend
  // esgotada, Resend fora do ar...). De hora em hora basta: quando a cota
  // volta, os pendentes saem na rodada seguinte. Aproveita e apaga os que
  // já foram entregues, mesmo com a fila pausada pela cota.
  filaEmails: {
    task: async () => {
      await processarFila();
      await conferirEntregas();
    },
    options: { rule: '0 * * * *' },
  },
};
