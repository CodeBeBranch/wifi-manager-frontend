<script setup>
import { ArrowRight } from 'lucide-vue-next'

const steps = ['申请经营类型', '资质审核与签约', '提交商品', '上架与维护']
</script>

<template>
  <div class="partner">
    <section class="splash">
      <div class="shell">
        <img src="./network.svg" alt="" />
        <div class="pitch">
          <div class="eyebrow">服务商入驻</div>
          <h1>把你的服务带到<em>市场</em></h1>
          <div class="ctas">
            <span>入驻申请暂未开放</span>
            <RouterLink class="outline" to="/market">浏览服务市场 <ArrowRight :size="17" /></RouterLink>
          </div>
        </div>
      </div>
    </section>
    <section class="shell showcase">
      <h2>从申请到上架</h2>
      <div class="steps">
        <article v-for="(title, index) in steps" :key="title">
          <b>0{{ index + 1 }}</b><h3>{{ title }}</h3>
        </article>
      </div>
    </section>
  </div>
</template>
