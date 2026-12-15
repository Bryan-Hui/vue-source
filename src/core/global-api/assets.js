/* @flow */

import { ASSET_TYPES } from 'shared/constants'
import { isPlainObject, validateComponentName } from '../util/index'

/**
 * 初始化 Vue 的三类「资源（asset）」注册方法：
 *   Vue.component(id, definition)
 *   Vue.directive(id, definition)
 *   Vue.filter(id, definition)
 *
 * ASSET_TYPES（见 src/shared/constants.js）= ['component', 'directive', 'filter']，
 * 三者的注册/读取逻辑高度相似，所以用同一个工厂函数循环生成，避免写三遍。
 */
export function initAssetRegisters (Vue: GlobalAPI) {
  /**
   * Create asset registration methods.
   */
  // 处理 component / directive / filter，依次在 Vue 上挂同名静态方法
  ASSET_TYPES.forEach(type => {
    /**
     * 统一的资源注册/读取方法（同一函数身兼二职，靠参数个数区分）：
     *
     * 【读取】只传 id（definition 缺省）：
     *   Vue.component('my-comp')  => 返回 Vue.options.components['my-comp']
     *
     * 【注册】传两个参数（id + definition）：
     *   规范化 definition 后存入 this.options[资源表][id]，并返回它。
     *
     * 注意这里用普通 function 而不是箭头函数：必须保留调用时的 this。
     *   - Vue.component(...)        时 this === Vue
     *   - 某个子类 Sub.component(...)时 this === Sub（extend.js 中把该方法复制给了子类）
     * 因此资源可以注册在全局（Vue.options），也可以注册在子类私有选项上。
     *
     * 资源表的 key 是 type + 's'：
     *   component -> options.components
     *   directive -> options.directives
     *   filter    -> options.filters
     */
    Vue[type] = function (
      id: string,                                  // 资源名，如组件标签名 'my-comp'
      definition: Function | Object                // 资源定义；不传/为假值表示「读取」
    ): Function | Object | void {
      // ---------- 读取分支：没有第二个参数 ----------
      if (!definition) {
        // 例如 type='component' 时取 this.options.components[id]
        return this.options[type + 's'][id]
      // ---------- 注册分支 ----------
      } else {
        /* istanbul ignore if */
        // 仅组件、仅开发环境：校验组件名是否合法
        // （不能是内置 HTML 标签、不能有非法字符等），非法时打印警告
        if (process.env.NODE_ENV !== 'production' && type === 'component') {
          validateComponentName(id)
        }

        // 【组件专用规范化】definition 是普通对象（最常见的写法）时：
        if (type === 'component' && isPlainObject(definition)) {
          // 1) 组件没显式写 name，就用注册 id 兜底（影响递归组件名、devtools 显示名）
          definition.name = definition.name || id
          // 2) 把普通对象转成「子类构造函数」。
          //    this.options._base 在 global-api/index.js 中被赋值为根构造函数 Vue，
          //    所以等价于 Vue.extend(definition)：原型继承 Vue + mergeOptions 合并选项，
          //    返回一个可 new 的 VueComponent 子类。
          //    （若 definition 本身已是函数/构造器，则原样使用，不走这里）
          definition = this.options._base.extend(definition)
        }

        // 【指令专用规范化】直接传了一个函数（指令简写）时，
        // 自动包装成完整指令定义对象：bind 和 update 都复用该函数
        if (type === 'directive' && typeof definition === 'function') {
          definition = { bind: definition, update: definition }
        }

        // 登记到对应资源表：Vue.options.components / directives / filters
        // 因为这些选项会在创建实例时经 mergeOptions 被每个实例继承，
        // 所以注册后任意实例的模板中都能全局使用该资源。
        this.options[type + 's'][id] = definition
        // 同时把规范化后的结果（组件时为构造函数）返回给调用方
        return definition
      }
    }
  })
}
