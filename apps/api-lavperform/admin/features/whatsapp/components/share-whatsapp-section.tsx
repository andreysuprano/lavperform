"use client"

import { useMemo, useState } from "react"
import { Link2Icon, UnlinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ConfirmActionDialog } from "@/features/billing/components/shared/confirm-action-dialog"
import { useCompanies } from "@/features/companies/companies-queries"

import type { CompanyWhatsappResponse } from "../types"
import {
  useCompanyWhatsappInstance,
  useCreateWhatsappShare,
  useDeleteWhatsappShare,
  usePreviewWhatsappShare,
} from "../whatsapp-queries"

export function ShareWhatsappSection({
  companyId,
  data,
}: {
  companyId: string
  data: CompanyWhatsappResponse
}) {
  const role = data.role ?? (data.instance ? "owner" : "none")
  const [shareOpen, setShareOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [targetId, setTargetId] = useState<string | undefined>()
  const [unlinkId, setUnlinkId] = useState<string | null>(null)

  const companiesQuery = useCompanies({
    page: 1,
    limit: 8,
    name: search || undefined,
  })
  const linkingFromTarget = role === "none"
  const previewOwnerId = linkingFromTarget ? targetId : companyId
  const previewTargetId = linkingFromTarget ? companyId : targetId
  const previewQuery = usePreviewWhatsappShare(previewOwnerId, previewTargetId)
  const ownerWhatsappQuery = useCompanyWhatsappInstance(
    linkingFromTarget ? targetId : undefined
  )
  const createShare = useCreateWhatsappShare(companyId)
  const deleteShare = useDeleteWhatsappShare(
    data.ownerCompany?.id ?? companyId
  )

  const companies = useMemo(
    () =>
      (companiesQuery.data?.items ?? []).filter(
        (company) => company.id !== companyId
      ),
    [companiesQuery.data?.items, companyId]
  )

  const preview = previewQuery.data
  const needsReplace = Boolean(
    preview?.hasOwnInstance || preview?.currentShareOwnerName
  )
  const selectedOwner = ownerWhatsappQuery.data
  const selectedOwnerCanShare =
    selectedOwner?.role === "owner" && Boolean(selectedOwner.instance)
  const selectedOwnerBlockedReason = !targetId
    ? null
    : ownerWhatsappQuery.isLoading
      ? null
      : selectedOwner?.role === "shared"
        ? "Esta loja já usa o WhatsApp de outra unidade. Escolha a loja dona."
        : !selectedOwner?.instance
          ? "Esta loja ainda não tem WhatsApp conectado. Escolha a loja dona da instância."
          : null

  if (role === "shared") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>WhatsApp compartilhado</CardTitle>
          <CardDescription>
            Esta loja usa a instância da unidade {data.ownerCompany?.name}. O
            agente em uso é o dessa unidade. Conectar, QR e desconectar ficam
            na loja dona.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => setUnlinkId(companyId)}
          >
            <UnlinkIcon />
            Desvincular
          </Button>
          <ConfirmActionDialog
            open={Boolean(unlinkId)}
            onOpenChange={(open) => {
              if (!open) setUnlinkId(null)
            }}
            title="Desvincular WhatsApp"
            description="A loja ficará sem WhatsApp até conectar uma instância própria."
            confirmLabel="Desvincular"
            destructive
            isPending={deleteShare.isPending}
            onConfirm={() => {
              if (!unlinkId || !data.ownerCompany?.id) return
              deleteShare.mutate(unlinkId, {
                onSuccess: () => setUnlinkId(null),
              })
            }}
          />
        </CardContent>
      </Card>
    )
  }

  if (role === "none") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usar WhatsApp de outra loja</CardTitle>
          <CardDescription>
            Vincule esta loja à instância de outra unidade para usar o mesmo
            número e o mesmo agente.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => setShareOpen(true)}>
            <Link2Icon />
            Escolher loja dona do WhatsApp
          </Button>
        </CardContent>

        <Dialog
          open={shareOpen}
          onOpenChange={(open) => {
            setShareOpen(open)
            if (!open) {
              setTargetId(undefined)
              setSearch("")
            }
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Usar WhatsApp de outra loja</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar loja dona pelo nome"
              />
              <ul className="flex max-h-48 flex-col gap-1 overflow-auto">
                {companies.map((company) => (
                  <li key={company.id}>
                    <Button
                      variant={targetId === company.id ? "secondary" : "ghost"}
                      className="w-full justify-start"
                      onClick={() => setTargetId(company.id)}
                    >
                      {company.name}
                    </Button>
                  </li>
                ))}
              </ul>
              {selectedOwnerBlockedReason && (
                <p className="text-sm text-muted-foreground">
                  {selectedOwnerBlockedReason}
                </p>
              )}
              {preview && selectedOwnerCanShare && (
                <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                  {preview.differentBusinessPartner && (
                    <p>
                      As lojas não são do mesmo parceiro. O vínculo ainda pode
                      ser feito.
                    </p>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                disabled={
                  !targetId ||
                  previewQuery.isLoading ||
                  ownerWhatsappQuery.isLoading ||
                  !selectedOwnerCanShare ||
                  createShare.isPending
                }
                onClick={() => {
                  if (!targetId) return
                  createShare.mutate(
                    {
                      ownerCompanyId: targetId,
                      targetCompanyId: companyId,
                    },
                    {
                      onSuccess: () => {
                        setShareOpen(false)
                        setTargetId(undefined)
                      },
                    }
                  )
                }}
              >
                Usar este WhatsApp
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    )
  }

  if (role !== "owner" || !data.instance) {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lojas que compartilham este WhatsApp</CardTitle>
        <CardDescription>
          Vincule outras lojas para usarem o mesmo número e o mesmo agente
          desta unidade.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {(data.sharedCompanies ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma loja vinculada ainda.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(data.sharedCompanies ?? []).map((company) => (
              <li
                key={company.id}
                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium">{company.name}</p>
                  <p className="text-xs text-muted-foreground">{company.email}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setUnlinkId(company.id)}
                >
                  Desvincular
                </Button>
              </li>
            ))}
          </ul>
        )}

        <Button onClick={() => setShareOpen(true)}>
          <Link2Icon />
          Compartilhar com outra loja
        </Button>
      </CardContent>

      <Dialog
        open={shareOpen}
        onOpenChange={(open) => {
          setShareOpen(open)
          if (!open) {
            setTargetId(undefined)
            setSearch("")
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Compartilhar WhatsApp</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar loja pelo nome"
            />
            <ul className="flex max-h-48 flex-col gap-1 overflow-auto">
              {companies.map((company) => (
                <li key={company.id}>
                  <Button
                    variant={targetId === company.id ? "secondary" : "ghost"}
                    className="w-full justify-start"
                    onClick={() => setTargetId(company.id)}
                  >
                    {company.name}
                  </Button>
                </li>
              ))}
            </ul>
            {preview && (
              <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                {preview.differentBusinessPartner && (
                  <p>
                    As lojas não são do mesmo parceiro. O vínculo ainda pode
                    ser feito.
                  </p>
                )}
                {preview.hasOwnInstance && (
                  <p>
                    Esta loja já tem instância própria. Confirmar vai
                    desconectar a antiga.
                  </p>
                )}
                {preview.currentShareOwnerName && (
                  <p>
                    Esta loja já compartilha o WhatsApp de{" "}
                    {preview.currentShareOwnerName}. Confirmar troca o vínculo.
                  </p>
                )}
                {preview.targetOwnsGroup && (
                  <p>
                    Esta loja já é dona de um grupo compartilhado. Desvincule
                    esse grupo antes.
                  </p>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              disabled={
                !targetId ||
                previewQuery.isLoading ||
                preview?.targetOwnsGroup ||
                createShare.isPending
              }
              onClick={() => {
                if (!targetId) return
                createShare.mutate(
                  {
                    targetCompanyId: targetId,
                    confirmReplace: needsReplace,
                  },
                  {
                    onSuccess: () => {
                      setShareOpen(false)
                      setTargetId(undefined)
                    },
                  }
                )
              }}
            >
              {needsReplace ? "Confirmar e compartilhar" : "Compartilhar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={Boolean(unlinkId)}
        onOpenChange={(open) => {
          if (!open) setUnlinkId(null)
        }}
        title="Desvincular loja"
        description="A loja ficará sem WhatsApp até conectar uma instância própria."
        confirmLabel="Desvincular"
        destructive
        isPending={deleteShare.isPending}
        onConfirm={() => {
          if (!unlinkId) return
          deleteShare.mutate(unlinkId, {
            onSuccess: () => setUnlinkId(null),
          })
        }}
      />
    </Card>
  )
}
