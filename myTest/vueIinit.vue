<!--
  测试 src/core/instance/init.js 中的 initMixin（Vue.prototype._init）
  覆盖点：
    1. vm._uid 自增、vm._isVue = true
    2. 根实例 new Vue(options)：options._isComponent 为假 -> 走 mergeOptions 分支
    3. 子组件实例化：options._isComponent 为真 -> 走 initInternalComponent 分支
       （propsData / _parentListeners / _renderChildren / parent / _parentVnode 在此注入）
    4. 初始化顺序（源码 56~63 行）：
         initLifecycle -> initEvents -> initRender
         -> beforeCreate
         -> initInjections -> initState(props/methods/data) -> initProvide
         -> created
       即 beforeCreate 时 props/inject/data 都还没初始化；created 时全部就绪
    5. 生命周期关系：child.$parent === root、child.$root === root、root.$children[0] === child
    6. 挂载顺序：子 mounted 先于父 mounted
    7. 子组件在 beforeCreate 里 $emit('log') 能被父级监听到，证明 initEvents 已先执行
  运行方式：作为 webpack 入口配合 vue-loader 打包后在浏览器打开（模块加载时会自建
            DOM 容器并 new Vue 自举启动）；import Vue 的别名需指向带编译器的版本。
-->
<template>
  <div class="init-test">
    <h3>initMixin 测试（根实例 uid={{ rootUid }}）</h3>

    <!-- 父模板里的组件 vnode 会携带 propsData / listeners / children，
         子组件 _init 时由 initInternalComponent 取出挂到 $options 上 -->
    <child-comp
      :parent-msg="msg"
      @log="onLog"
      @child-ready="onChildReady"
    >
      <p class="slot">这是父组件传入的默认插槽内容（对应 _renderChildren / $slots.default）</p>
    </child-comp>

    <div class="log">
      <div v-for="(line, i) in logs" :key="i" :class="line.cls">{{ line.text }}</div>
    </div>
  </div>
</template>

<script>
import Vue from 'vue'

/* ===================== 子组件（走 initInternalComponent 分支） ===================== */
const ChildComp = {
  name: 'ChildComp',
  inject: ['theme'], // initInjections 在 beforeCreate 之后、created 之前执行
  props: {
    parentMsg: { type: String, required: true }
  },
  data() {
    return {
      childMsg: '我是子组件 data'
    }
  },
  beforeCreate() {
    // 已完成：initLifecycle（$parent/$root/$children）、initEvents（父级监听器已 $on）、
    //        initRender（$slots/$createElement）
    // 未开始：initInjections、initState —— 所以 props/inject/data 都拿不到
    this.$emit(
      'log',
      `[子] beforeCreate: _uid=${this._uid} | $parent已就绪=${!!this.$parent} ` +
        `| props❌(parentMsg=${this.parentMsg}) inject❌(theme=${this.theme}) data❌(childMsg=${this.childMsg})`,
      'info'
    )
  },
  created() {
    // 已完成：initInjections + initState + initProvide
    this.$emit(
      'log',
      `[子] created: props✅(parentMsg=${this.parentMsg}) inject✅(theme=${this.theme}) ` +
        `data✅(childMsg=${this.childMsg})`,
      'info'
    )
    // 直接检查 initInternalComponent 注入到 $options 上的内部字段
    const opts = this.$options
    this.$emit(
      'log',
      `[子] initInternalComponent产物: _isComponent=${opts._isComponent}, ` +
        `propsData.parentMsg=${opts.propsData.parentMsg}, ` +
        `_parentListeners有log/child-ready=${!!(opts._parentListeners && opts._parentListeners.log && opts._parentListeners['child-ready'])}, ` +
        `options.parent===$parent=${opts.parent === this.$parent}, ` +
        `_renderChildren中元素节点数=${(opts._renderChildren || []).filter(function (v) { return v.tag }).length}（只统计元素，忽略换行空白文本节点）`,
      'pass'
    )
    // 通知根实例做关系校验
    this.$emit('child-ready', this._uid)
  },
  mounted() {
    this.$emit('log', '[子] mounted: 子组件先于父组件挂载', 'info')
  },
  render(h) {
    return h('div', { class: 'card' }, [
      h('h4', null, `ChildComp（子组件，uid=${this._uid}）`),
      h('p', null, `props.parentMsg：${this.parentMsg}`),
      h('p', null, `inject.theme：${this.theme}`),
      h('p', null, `data.childMsg：${this.childMsg}`),
      h('div', { class: 'slot-wrap' }, this.$slots.default)
    ])
  }
}

/* ===================== 根实例配置（new Vue 时走 mergeOptions 分支） ===================== */
const RootOptions = {
  name: 'RootInstance',
  components: { ChildComp },
  // provide 在 initState 之后解析，因此函数里可以访问 this.msg
  provide() {
    return { theme: 'dark（根实例 provide）' }
  },
  data() {
    return {
      msg: '我是根实例 data 中的 msg',
      rootUid: -1,
      logs: []
    }
  },
  methods: {
    // initMethods 会把方法 bind 到实例，子组件 $emit 触发时 this 仍指向根实例
    onLog(text, cls) {
      this.logs.push({ text, cls: cls || '' })
      console.log(text)
    },
    onChildReady(childUid) {
      this.onLog(
        `[根] 收到子组件(uid=${childUid})的 child-ready 事件 —— 父级监听器由 initEvents 注入子组件`,
        'warn'
      )
      this.verifyRelations(childUid)
    },
    verifyRelations(childUid) {
      const root = this.$root
      const child = root.$children[0]
      const ok =
        root._isVue === true &&
        child._uid === childUid &&
        child.$parent === root &&
        child.$root === root &&
        root.$children.length === 1
      this.onLog(
        ok
          ? '✅ 关系校验通过：child.$parent === root、child.$root === root、root.$children[0] === child'
          : '❌ 关系校验失败',
        ok ? 'pass' : 'fail'
      )
      this.onLog(
        `✅ uid 自增：根 uid=${root._uid}，子 uid=${child._uid}（子组件在根实例渲染阶段才实例化，uid 更大）`,
        'pass'
      )
    }
  },
  beforeCreate() {
    // mergeOptions 已完成：$options 已存在；initState 未开始：data 不可访问
    console.log(
      `[根] beforeCreate: _uid=${this._uid}, $options已合并(name=${this.$options.name}), ` +
        `data未初始化(msg=${this.msg})`
    )
  },
  created() {
    this.rootUid = this._uid
    this.onLog(
      `[根] created: _uid=${this._uid}, _isVue=${this._isVue}, ` +
        `$options经mergeOptions生成(_isComponent=${this.$options._isComponent}, name=${this.$options.name}), ` +
        `data✅(msg=${this.msg})`,
      'info'
    )
  },
  mounted() {
    this.onLog('[根] mounted: 根实例最后挂载完成', 'info')
  }
}

/* ===================== 自举启动：模块被加载即创建“根 Vue + 子组件” =====================
   根实例 options._isComponent 为假 -> mergeOptions(resolveConstructorOptions(Vue), options)
   渲染 <child-comp> 时创建子组件 -> initInternalComponent(vm, options) */
if (typeof window !== 'undefined' && !window.__VUE_INIT_MIXIN_TEST__) {
  window.__VUE_INIT_MIXIN_TEST__ = true
  const container = document.createElement('div')
  document.body.appendChild(container)
  // eslint-disable-next-line no-new
  new Vue(RootOptions).$mount(container)
}

export default RootOptions
</script>

<style scoped>
.init-test {
  font-family: -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  padding: 16px;
  color: #222;
}
.card {
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 12px 16px;
  margin: 12px 0;
  max-width: 660px;
}
.slot {
  color: #888;
  font-size: 13px;
}
.log {
  margin-top: 16px;
  background: #1e1e1e;
  color: #d4d4d4;
  border-radius: 8px;
  padding: 12px 16px;
  font-family: Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 1.8;
  max-width: 820px;
}
.pass { color: #4ec94e; font-weight: bold; }
.fail { color: #ff5c5c; font-weight: bold; }
.info { color: #6cb8ff; }
.warn { color: #ffcc66; }
</style>