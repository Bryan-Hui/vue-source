<template>
  <div class="child-block">
    <p>ChildBlock.vue（验证 scoped 样式隔离，不影响外部同名 class）</p>
  </div>
</template>

<script>
export default {
  name: 'ChildBlock'
}
</script>

<style scoped>
.child-block {
  background: #e7f5ff;
  border-left: 4px solid #4a90d9;
  padding: 8px 12px;
  margin-top: 10px;
}
</style>
