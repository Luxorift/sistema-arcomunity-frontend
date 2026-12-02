import type { Page } from 'playwright-core'

/** Las pruebas usan cuentas ficticias compartidas. La decisión se registra solo en su sesión. */
export async function continuarDemo(p: Page) {
  const aceptar = p.getByRole('button', { name: 'Aceptar y continuar' })
  const panel = p.locator('#contenido')
  await aceptar.or(panel).first().waitFor({ state: 'visible', timeout: 30000 })
  if (await aceptar.isVisible()) {
    await p.getByRole('checkbox', { name: /He leído el aviso/ }).check()
    await aceptar.click()
    await panel.waitFor({ state: 'visible', timeout: 30000 })
  }
}
