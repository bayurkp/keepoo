import { Cloud, KeyRound, Lock, Palette, Settings, Shield } from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'Local Browser Vault',
    email: 'Zero-backend client mode',
    avatar: '',
  },
  teams: [],
  navGroups: [
    {
      title: 'Workspace',
      items: [
        {
          title: 'Unlock / Open',
          url: '/',
          icon: Lock,
        },
        {
          title: 'Vault',
          url: '/vault',
          icon: KeyRound,
        },
        {
          title: 'Sync & Backup',
          url: '/sync',
          icon: Cloud,
        },
      ],
    },
    {
      title: 'Preferences',
      items: [
        {
          title: 'Settings',
          icon: Settings,
          items: [
            {
              title: 'Security & Cloud',
              url: '/settings',
              icon: Shield,
            },
            {
              title: 'Appearance',
              url: '/settings/appearance',
              icon: Palette,
            },
          ],
        },
      ],
    },
  ],
}
