/*
 * 极简浏览器端 SFC loader（教学版，模拟 vue-loader 核心流程）
 *
 * 真实构建工具（webpack + vue-loader / vite）在 Node 端完成同样的事：
 *   .vue 源码
 *     → compiler.parseComponent() 拆成 template / script / style 三个 block
 *     → compiler.compile(template) 编译成 render 函数字符串
 *     → script 的 export default 转成对象
 *     → scoped CSS 加上 [data-v-xxx] 属性选择器
 *     → 组装成 { name, data, methods, render, ... } 组件选项
 */
;(function () {
  var compiler = window.VueTemplateCompiler
  var uid = 0

  // 把 scoped CSS 的每个选择器加上 [data-v-hash]
  // 真实实现由 PostCSS 完成，这里用正则做教学级处理
  function scopeCss(css, id) {
    return css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map(function (rule) {
        var idx = rule.indexOf('{')
        if (idx === -1) return ''
        var selectors = rule.slice(0, idx).trim()
        var body = rule.slice(idx)
        if (!selectors) return ''
        var scoped = selectors.split(',').map(function (s) {
          return s.trim() + '[' + id + ']'
        }).join(',')
        return scoped + ' ' + body + '}'
      })
      .join('\n')
  }

  function injectStyle(css) {
    var style = document.createElement('style')
    style.appendChild(document.createTextNode(css))
    document.head.appendChild(style)
  }

  // 加载并编译 .vue 文件，返回组件选项（Promise，对应异步组件工厂可直接用）
  window.loadSfc = function (url) {
    return fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error('加载失败: ' + url + '（需通过 http 服务访问，不能 file:// 双击）')
        return res.text()
      })
      .then(function (source) {
        // ① parseComponent：把 SFC 拆成 blocks
        var sfc = compiler.parseComponent(source)

        // ② compile：template 字符串 → render 函数字符串（with(this){...}）
        var compiled = compiler.compile(sfc.template.content)
        if (compiled.errors && compiled.errors.length) {
          console.error('[sfc-loader] template 编译错误:', compiled.errors)
        }

        // ③ script：把 ESM 的 export default 变成 CommonJS 返回值后执行
        var script = sfc.script
          ? sfc.script.content
              .replace(/export\s+default/, 'return ')
              .replace(/import\s+.*?;/g, '') // 教学版忽略 import
          : 'return {}'
        // eslint-disable-next-line no-new-func
        var options = new Function(script)()

        // ④ render 字符串转成真正的函数（编译产物里用到 _c/_v/_s 等，运行时从 vm 上取）
        options.render = new Function(compiled.render) // 配合 with(this) 体内可访问 vm
        if (compiled.staticRenderFns) {
          options.staticRenderFns = compiled.staticRenderFns.map(function (fn) {
            return new Function(fn)
          })
        }

        // ⑤ 处理 style blocks（支持 scoped）
        var scopeId = null
        ;(sfc.styles || []).forEach(function (block) {
          var css = block.content
          if (block.scoped) {
            scopeId = 'data-v-' + (++uid).toString(16) + Math.random().toString(16).slice(2, 6)
            css = scopeCss(css, scopeId)
          }
          injectStyle(css)
        })

        // scoped：vue-loader 会给组件选项直接挂 _scopeId，
        // patch 时（src/core/vdom/patch.js:335）渲染到组件根节点 attribute
        if (scopeId) {
          options._scopeId = scopeId
        }

        console.log('[sfc-loader] 编译完成:', url, {
          blocks: {
            template: !!sfc.template,
            script: !!sfc.script,
            styles: (sfc.styles || []).length
          },
          renderSource: compiled.render,
          options: options
        })
        return options
      })
  }
})()
