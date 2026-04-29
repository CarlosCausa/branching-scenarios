import { useState } from 'react'
import ReactiveButton from 'reactive-button'

type Props = {
  label: string
  color?: 'primary'|'secondary'|'dark'|'light'|'green'|'red'|'yellow'|'teal'|'violet'|'blue'
  onClick: () => void
}

export default function ChoiceButton({ label, color = 'primary', onClick }: Props) {
  const [state, setState] = useState<'idle'|'loading'|'success'|'error'>('idle')

  const handle = async () => {
    try {
      setState('loading')
      // ejecutamos la acción inmediatamente (no bloqueamos la navegación)
      onClick()
      // pequeño “ping” visual
      setTimeout(() => setState('success'), 200)
      setTimeout(() => setState('idle'), 700)
    } catch {
      setState('error')
      setTimeout(() => setState('idle'), 1000)
    }
  }

  return (
    <ReactiveButton
      buttonState={state}
      onClick={handle}
      idleText={label}
      loadingText="..."
      successText="¡Listo!"
      errorText="Oops"
      color={color}
      rounded
      shadow
      size="normal"   // valores válidos: tiny | small | normal | large
      width="100%"    // ocupa toda la celda del grid
      height="44px"
      animation
    />
  )
}
