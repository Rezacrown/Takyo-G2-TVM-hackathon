import { Radio } from 'lucide-react'
import { BottomNav } from './components/BottomNav.tsx'
import { G2LensMirror } from './components/G2LensMirror.tsx'
import { Badge } from './components/ui/badge.tsx'
import { useTakyoApp } from './hooks/useTakyoApp.ts'
import { useAppRouter } from './lib/router.ts'
import { HistoryPage } from './pages/HistoryPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { MarketPage } from './pages/MarketPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { TradePage } from './pages/TradePage.tsx'

export function App() {
  const { route, navigate } = useAppRouter()
  const app = useTakyoApp(route)
  const { hudState } = app

  return (
    <div className="min-h-screen bg-[#ECECEF] text-neutral-950">
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-[#F7F7F8] sm:border-x sm:border-neutral-200/80 sm:shadow-[0_0_40px_rgba(0,0,0,0.06)]">
        <header className="flex items-center justify-between gap-3 px-4 pb-3 pt-5">
          <div>
            <p className="text-[11px] font-medium text-neutral-500">Even G2 · Track 03</p>
            <h1 className="text-xl font-bold tracking-tight text-neutral-950">Takyo</h1>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={app.health?.okxPublicReachable ? 'bull' : 'secondary'}>
              <Radio className="h-3 w-3" />
              <span>{app.health?.okxPublicReachable ? 'OKX Live' : 'Syncing'}</span>
            </Badge>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-bold text-white shadow-xs">
              TK
            </span>
          </div>
        </header>

        <main className="flex-1 space-y-4 px-4 pb-24">
          {route !== 'home' && (
            <G2LensMirror
              hudText={app.hudText}
              screen={hudState.screen}
              confirmStatus={hudState.confirmStatus}
              connectionStatus={app.connectionStatus}
              connectionDetail={app.connectionDetail}
              lastGesture={hudState.lastGesture}
              pinnedCount={hudState.preferences.pinnedNarrativeIds.length}
              activeIndex={hudState.activePinnedIndex}
              showControls
              collapsible
              defaultCollapsed
              onSimulateGesture={app.applyGesture}
            />
          )}

          {route === 'home' && (
            <HomePage
              radar={hudState.radar}
              session={hudState.session}
              loading={app.loadingRadar}
              voiceBusy={app.voiceBusy}
              error={hudState.radarError}
              preferences={hudState.preferences}
              activeNarrative={app.activeNarrative}
              activeSymbol={app.leadToken?.symbol}
              activePinnedIndex={hudState.activePinnedIndex}
              screen={hudState.screen}
              confirmStatus={hudState.confirmStatus}
              lastGesture={hudState.lastGesture}
              hudText={app.hudText}
              connectionStatus={app.connectionStatus}
              connectionDetail={app.connectionDetail}
              onSimulateGesture={app.applyGesture}
              onSubmitVoiceText={text => void app.runVoiceSubmission({ text })}
              onSubmitVoiceAudio={(audioBase64, format) =>
                void app.runVoiceSubmission({ audioBase64, audioFormat: format })
              }
              onVoiceError={app.showToast}
              onFocusOnG2={app.handleFocusOnG2}
              onOpenMarket={() => navigate('market')}
              onOpenTrade={() => navigate('trade')}
              onRefresh={() => void app.refreshLiveData(hudState.preferences.language)}
            />
          )}

          {route === 'market' && (
            <MarketPage
              radar={hudState.radar}
              loading={app.loadingRadar}
              error={hudState.radarError}
              preferences={hudState.preferences}
              activeNarrativeId={app.activeNarrative?.id ?? null}
              onRefresh={() => void app.refreshLiveData(hudState.preferences.language)}
              onTogglePin={app.handleTogglePin}
              onToggleToken={app.handleToggleToken}
              onFocusOnG2={app.handleFocusOnG2}
            />
          )}

          {route === 'trade' && (
            <TradePage
              session={hudState.session}
              alerts={app.alerts}
              loading={app.loadingTrading}
              preferences={hudState.preferences}
              activeNarrative={app.activeNarrative}
              leadToken={app.leadToken}
              onRefresh={() => void app.refreshTradingData()}
              onProposeTrade={app.handleProposeTrade}
              onCreateAlert={app.handleCreateAlert}
              onAckAlert={app.handleAckAlert}
              onDeleteAlert={app.handleDeleteAlert}
            />
          )}

          {route === 'history' && (
            <HistoryPage
              history={app.history}
              loading={app.loadingTrading}
              onRefresh={() => void app.refreshTradingData()}
            />
          )}

          {route === 'settings' && (
            <SettingsPage
              preferences={hudState.preferences}
              health={app.health}
              onChangeLanguage={app.handleChangeLanguage}
              onChangeNotional={app.handleChangeNotional}
              onOpenMarket={() => navigate('market')}
            />
          )}
        </main>
      </div>

      {app.toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-40 max-w-[390px] -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-2 text-center text-xs font-medium text-white shadow-lg"
        >
          {app.toastMessage}
        </div>
      )}

      <BottomNav activeTab={route} onSelectTab={navigate} />
    </div>
  )
}
