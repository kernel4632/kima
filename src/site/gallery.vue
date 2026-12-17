<!-- 首页自动画廊：组件目录、属性表、标签名与示例全部自动生成。
     新增组件后刷新即出现，不需要改这里。 -->
<script setup>
import { catalog } from "./catalog.js";
</script>

<template>
  <main class="kima-gallery">
    <header class="kima-gallery__top">
      <h1>KIMA</h1>
      <span class="kima-gallery__count">{{ catalog.length }} 个组件</span>
    </header>

    <p v-if="!catalog.length" class="kima-gallery__empty">
      还没有组件。把 .ce.vue 放进 src/components/ 就会出现在这里。
    </p>

    <section v-for="item in catalog" :key="item.slug" class="kima-gallery__card">
      <header class="kima-gallery__head">
        <h2>{{ item.name }}</h2>
        <code>&lt;{{ item.tag }}&gt;</code>
        <span class="kima-gallery__tier">{{ item.tier }}</span>
      </header>
      <p class="kima-gallery__desc">{{ item.description }}</p>

      <div class="kima-gallery__demo">
        <component :is="item.demo" v-if="item.demo" />
        <em v-else>未提供示例（新增 src/demos/{{ item.slug }}.vue 自动显示）</em>
      </div>

      <details class="kima-gallery__api" v-if="item.attributes.length || item.events.length">
        <summary>属性与事件</summary>
        <table v-if="item.attributes.length">
          <thead><tr><th>属性</th><th>类型</th><th>默认</th></tr></thead>
          <tbody>
            <tr v-for="attr in item.attributes" :key="attr.name">
              <td><code>{{ attr.name }}</code></td>
              <td><code>{{ attr.type }}</code></td>
              <td><code>{{ attr.default }}</code></td>
            </tr>
          </tbody>
        </table>
        <p v-if="item.events.length" class="kima-gallery__events">
          事件：<code v-for="event in item.events" :key="event">{{ event }}</code>
        </p>
      </details>

      <details class="kima-gallery__source">
        <summary>用法</summary>
        <pre><code>{{ item.examples }}</code></pre>
      </details>
    </section>
  </main>
</template>

<style scoped>
.kima-gallery {
  max-width: 960px;
  margin: 0 auto;
  padding: 32px 24px 64px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.kima-gallery__top { display: flex; align-items: baseline; gap: 12px; }
.kima-gallery__top h1 { margin: 0; font-size: 24px; }
.kima-gallery__count { color: #666; font-size: 14px; }
.kima-gallery__empty { color: #666; }
.kima-gallery__card {
  border: 1px solid #ddd;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.kima-gallery__head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.kima-gallery__head h2 { margin: 0; font-size: 18px; }
.kima-gallery__head code { background: #f2f2f2; padding: 2px 6px; border-radius: 6px; font-size: 13px; }
.kima-gallery__tier { font-size: 12px; color: #666; }
.kima-gallery__desc { margin: 0; color: #444; font-size: 14px; }
.kima-gallery__demo {
  min-height: 48px;
  padding: 16px;
  background: #fafafa;
  border-radius: 8px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.kima-gallery__demo em { color: #888; font-size: 13px; }
.kima-gallery__api table { border-collapse: collapse; margin-top: 8px; font-size: 13px; }
.kima-gallery__api th, .kima-gallery__api td { border: 1px solid #ddd; padding: 4px 8px; text-align: left; }
.kima-gallery__events { margin: 8px 0 0; font-size: 13px; }
.kima-gallery__events code { margin-right: 6px; }
.kima-gallery__source pre { margin: 8px 0 0; padding: 10px; background: #f2f2f2; border-radius: 8px; overflow: auto; font-size: 13px; }
</style>
