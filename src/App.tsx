import { Navigate, Route, Routes } from 'react-router-dom'
import { HomePage } from './pages/HomePage'
import { WaterfallDemoPage } from './demos/waterfall/WaterfallDemoPage'
import { KeyboardDemoPage } from './demos/keyboard/KeyboardDemoPage'
import { TelegramChatDemoPage } from './demos/telegram-chat/TelegramChatDemoPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/waterfall" element={<WaterfallDemoPage />} />
      <Route path="/keyboard" element={<KeyboardDemoPage />} />
      <Route path="/telegram-chat" element={<TelegramChatDemoPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
