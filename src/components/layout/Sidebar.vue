<template>
  <nav :class="['sidebar-drawer', isDrawerOpen ? 'open' : '', isSidebarCollapsed ? 'collapsed' : '']">
    <!-- 侧边栏头部 Header（更充裕的垂直品牌空间） -->
    <div class="sidebar-header">
      <div class="sidebar-header-left">
        <div class="brand-logo-mini">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="trSideGull" x1="4" y1="19.6" x2="28" y2="10.6" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#0051A8"/>
                <stop offset="55%" stop-color="#007AFF"/>
                <stop offset="100%" stop-color="#5AC8FA"/>
              </linearGradient>
            </defs>
            <rect x="1" y="1" width="30" height="30" rx="8.5" fill="#FFFFFF"/>
            <path
              d="M4.1 19.8C6.3 13.0 12.1 12.2 15.5 18.0C18.1 11.0 23.7 9.4 27.9 13.4C24.1 12.1 20.0 13.8 17.0 21.4C16.5 22.6 14.9 22.6 14.4 21.3C11.8 15.4 8.1 15.7 4.1 19.8Z"
              fill="url(#trSideGull)"
            />
          </svg>
        </div>
        <div class="sidebar-brand-text">
          <h1 class="sidebar-title">Trade Review</h1>
        </div>
      </div>
    </div>

    <!-- 侧边栏主导航 Nav Items -->
    <div class="sidebar-nav space-y-1.5">
      <template v-for="item in navItems" :key="item.id">
        <div
          v-if="item.id === 'analytics-behavior'"
          class="my-2 border-t-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A]"
        ></div>
        <button
          class="nav-item"
          :class="{ active: activeTab === item.id }"
          @click="switchTab(item.id)"
          :title="isSidebarCollapsed ? item.label : ''"
        >
        <span class="nav-item-icon">
          <!-- 交易日历 (Calendar) -->
          <svg v-if="item.id === 'analytics-behavior'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          <!-- 持仓详情 (BarChart 仓位与资产柱状图，直观清晰，绝无视觉歧义) -->
          <svg v-else-if="item.id === 'open-positions'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="20" x2="18" y2="10"></line>
            <line x1="12" y1="20" x2="12" y2="4"></line>
            <line x1="6" y1="20" x2="6" y2="14"></line>
          </svg>
          <!-- 交易明细 (账单凭证图标) -->
          <svg v-else-if="item.id === 'transactions'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
          </svg>
          <!-- 个股看盘 (TrendingUp K线行情) -->
          <svg v-else-if="item.id === 'market'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
            <polyline points="17 6 23 6 23 12"></polyline>
          </svg>
          <!-- 市场榜单 (Flame/Grid 榜单筛选) -->
          <svg v-else-if="item.id === 'screener'" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
          </svg>
        </span>
        <span>{{ item.label }}</span>
      </button>
      </template>

      <!-- 底部设置按钮 -->
      <div class="pt-2 mt-2 border-t-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A]">
        <button
          class="nav-item"
          :class="{ active: activeTab === 'settings' }"
          @click="switchTab('settings')"
          :title="isSidebarCollapsed ? '系统设置' : ''"
        >
          <span class="nav-item-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </span>
          <span>系统设置</span>
        </button>
      </div>
    </div>

    <!-- 侧边栏左下角退出应用按钮 -->
    <div class="sidebar-footer">
      <button
        class="nav-item hover:!text-rose-600 dark:hover:!text-rose-400 hover:!bg-rose-50/70 dark:hover:!bg-rose-950/30"
        @click="handleExitApp"
        :title="isSidebarCollapsed ? '退出应用' : ''"
      >
        <span class="nav-item-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
        </span>
        <span>退出应用</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { invoke } from '@tauri-apps/api/core';
import { useLedger } from '../../composables/useLedger';
import { isTauriEnv } from '../../utils/api';
import type { TabName } from '../../types/ledger';

const {
  activeTab,
  isSidebarCollapsed,
  isDrawerOpen,
  switchTab
} = useLedger();

// 行情看盘功能置顶，复盘账单功能紧随其后
const navItems: { id: TabName; label: string }[] = [
  { id: 'market', label: '个股看盘' },
  { id: 'screener', label: '市场榜单' },
  { id: 'analytics-behavior', label: '交易复盘' },
  { id: 'open-positions', label: '持仓详情' },
  { id: 'transactions', label: '交易明细' }
];

async function handleExitApp() {
  if (isTauriEnv()) {
    try {
      await invoke('exit_app');
      return;
    } catch {}
  }
  if (typeof window !== 'undefined') {
    window.close();
  }
}
</script>
