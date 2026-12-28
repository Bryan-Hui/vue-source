<!--
  这是一个标准的 Vue2 SFC（Single File Component，单文件组件）。
  浏览器本身不认识 .vue 文件，必须由构建工具（vue-loader / vite）或
  vue-template-compiler 编译。本目录演示用官方 compiler 在浏览器端
  模拟整个编译过程。
-->
<template>
  <div class="sfc-card">
    <h3>{{ title }}</h3>
    <p class="num">计数：{{ count }}（双倍：{{ double }}）</p>
    <button @click="count++">+1</button>
    <button class="reset" @click="reset">重置</button>
    <slot></slot>
  </div>
</template>

<script>
// SFC 的 <script> 默认导出组件选项对象（ESM 语法，本演示由 loader 转换）
export default {
  name: 'CounterCard',
  props: {
    title: { type: String, default: 'SFC 组件' }
  },
  data() {
    return { count: 0 }
  },
  computed: {
    double() {
      return this.count * 2
    }
  },
  methods: {
    reset() {
      this.count = 0
    }
  },
  mounted() {
    console.log('[SFC] CounterCard mounted，scoped style 已注入')
  }
}
</script>

<style scoped>
.sfc-card {
  border: 1px solid #1a7f37;
  border-radius: 8px;
  padding: 14px;
  max-width: 320px;
  background: #f0fff4;
}
.num { font-weight: bold; color: #1a7f37; }
button { margin: 3px; padding: 4px 12px; cursor: pointer; }
.reset { border-color: #dc3545; color: #dc3545; }
</style>
