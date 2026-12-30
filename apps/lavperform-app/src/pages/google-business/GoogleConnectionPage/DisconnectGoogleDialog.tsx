import { Button, Dialog, Portal, Text } from '@chakra-ui/react'
import { useState } from 'react'

import { googleErrorMessage } from '../googleArea'

export function DisconnectGoogleDialog({
  email,
  onConfirm,
}: {
  email: string
  onConfirm: () => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setPending(true)
    setError('')
    try {
      await onConfirm()
      setOpen(false)
    } catch (err) {
      setError(googleErrorMessage(err, 'Não foi possível desconectar a conta'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog.Root
      onOpenChange={(details) => {
        if (pending) return
        setError('')
        setOpen(details.open)
      }}
      open={open}
      placement="center"
      role="alertdialog"
      size="sm"
    >
      <Dialog.Trigger asChild>
        <Button
          flexShrink={0}
          variant="outline"
        >
          Desconectar
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Desconectar conta Google?</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Dialog.Description color="fg.muted">
                A conta{' '}
                <Text
                  as="strong"
                  color="fg"
                  fontWeight="semibold"
                  overflowWrap="anywhere"
                >
                  {email}
                </Text>{' '}
                será desconectada e a seleção de perfil e de conta Ads será
                removida. Relatórios, avaliações e respostas automáticas deixam
                de funcionar até você conectar uma conta de novo.
              </Dialog.Description>
              {error ? (
                <Text
                  color="fg.error"
                  mt={3}
                  role="alert"
                >
                  {error}
                </Text>
              ) : null}
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button
                  disabled={pending}
                  variant="outline"
                >
                  Cancelar
                </Button>
              </Dialog.ActionTrigger>
              <Button
                colorPalette="red"
                loading={pending}
                onClick={() => {
                  void confirm()
                }}
              >
                Sim, desconectar
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
