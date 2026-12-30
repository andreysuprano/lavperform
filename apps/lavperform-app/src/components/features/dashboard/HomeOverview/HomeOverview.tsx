import { Skeleton, Stack, Text } from '@chakra-ui/react'
import { memo } from 'react'

import { useWhiteLabel } from '@/config'
import { useAuth } from '@/context/AuthContext'
import { useDashboardCustomersInsights } from '@/hooks/queries'
import { getHomeVariant } from '@/utils/dashboard/homeOverview'

import { HomeBaseView } from './HomeBaseView'
import { HomeContactsView } from './HomeContactsView'
import { HomeEmptyView } from './HomeEmptyView'
import { HomeGoogleCard } from './HomeGoogleCard'
import { HomeMetaSocialCard } from './HomeMetaSocialCard'

/** Início: lê a base da loja e escolhe a versão (base, contatos ou vazia). */
function HomeOverviewBase() {
  const { selectedCompany } = useAuth()
  const { texts } = useWhiteLabel()
  const { data, isError } = useDashboardCustomersInsights(selectedCompany?.id)
  const storeName = selectedCompany?.name ?? texts.appShortName
  const storeLogo = selectedCompany?.avatarUrl || undefined

  if (!data) {
    if (isError) {
      return (
        <Text
          color="fg.muted"
          fontSize="sm"
        >
          Não foi possível carregar sua base agora.
        </Text>
      )
    }

    return (
      <Stack gap={6}>
        <Skeleton
          borderRadius="xl"
          height="200px"
        />
        <Stack
          direction={{ base: 'column', lg: 'row' }}
          gap={3}
        >
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton
              flex={1}
              height="96px"
              key={idx}
            />
          ))}
        </Stack>
      </Stack>
    )
  }

  const variant = getHomeVariant(data)

  const view =
    variant === 'base' ? (
      <HomeBaseView
        data={data}
        storeLogo={storeLogo}
        storeName={storeName}
      />
    ) : variant === 'contacts' ? (
      <HomeContactsView
        companyId={selectedCompany?.id}
        data={data}
        storeLogo={storeLogo}
        storeName={storeName}
      />
    ) : (
      <HomeEmptyView
        storeLogo={storeLogo}
        storeName={storeName}
      />
    )

  return (
    <Stack gap={6}>
      {view}
      <HomeGoogleCard />
      <HomeMetaSocialCard />
    </Stack>
  )
}

export const HomeOverview = memo(HomeOverviewBase)
