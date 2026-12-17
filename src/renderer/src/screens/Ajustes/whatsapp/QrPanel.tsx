import { QrCode } from './QrCode'

const steps = ['Abra o WhatsApp no celular', 'Toque em Configurações e depois em Dispositivos conectados', 'Toque em Conectar dispositivo e aponte a câmera para o código']

/** The pairing code beside the steps to read it. The code changes by itself every few seconds. */
export function QrPanel({ qr, onCancel, busy }: { qr: string; onCancel: () => void; busy: boolean }) {
  return (
    <div className="aj-card wa-qr">
      <QrCode value={qr} />
      <div className="wa-qr__side">
        <ol className="wa-qr__steps">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p className="aj-card__hint">O código se renova sozinho por alguns minutos. Se ninguém ler, ele expira e nada fica conectado.</p>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
