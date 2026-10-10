import { Resend } from 'resend'

// Instanciation différée : au niveau module, un build sans RESEND_API_KEY échoue
// pendant la collecte des pages avant même d'atteindre le moindre handler.
let _resendClient: Resend | null = null

export function getResend(): Resend {
  if (!_resendClient) {
    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      throw new Error('RESEND_API_KEY is missing from environment variables')
    }
    _resendClient = new Resend(apiKey)
  }
  return _resendClient
}
