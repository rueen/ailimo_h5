<template>
  <app-layout>
    <div class="animal-page page-content">
      <page-title title="动物订购" @back="router.back()" />
      
      <!-- 查看收费标准入口 -->
      <div class="price-link-section">
        <div class="price-link-section-text" @click="viewPrice">
          <span>查看收费标准</span>
          <van-icon name="arrow" />
        </div>
      </div>
      
      <van-form @submit="handleSubmit" ref="formRef">
        <van-cell-group>
          <!-- 品牌 -->
          <universal-picker
            v-model="formData.brand_id"
            :columns="brandOptions"
            label="品牌"
            placeholder="请选择品牌"
            required
            :rules="[{ required: true, message: '请选择品牌' }]"
            @change="onBrandChange"
          />
          
          <!-- 品系 -->
          <universal-picker
            v-model="formData.variety_id"
            :columns="varietyOptions"
            label="品系"
            placeholder="请先选择品牌"
            required
            :disabled="!formData.brand_id"
            :rules="[{ required: true, message: '请选择品系' }]"
          />
          
          <!-- 规格 -->
          <universal-picker
            v-model="formData.specification_id"
            :columns="specificationOptions"
            label="规格"
            placeholder="请选择规格"
            required
            :rules="[{ required: true, message: '请选择规格' }]"
          />
          
          <!-- 性别 -->
          <universal-picker
            v-model="formData.gender"
            :columns="genderOptions"
            label="性别"
            placeholder="请选择性别"
            required
          />
          
          <!-- 环境 -->
          <universal-picker
            v-model="formData.environment_id"
            :columns="environmentOptions"
            label="环境"
            placeholder="请选择环境"
            required
            :rules="[{ required: true, message: '请选择环境' }]"
          />
          
          <!-- 要求 -->
          <universal-picker
            v-model="formData.requirement_id"
            :columns="requirementOptions"
            label="要求"
            placeholder="请选择要求"
            required
            :rules="[{ required: true, message: '请选择要求' }]"
          />
          
          <!-- 数量 -->
          <van-field
            v-model="formData.quantity"
            type="digit"
            label="数量"
            placeholder="请输入数量"
            required
            :rules="quantityRules"
          />
          
          <!-- 是否打耳标 -->
          <van-cell title="是否打耳标">
            <template #value>
              <van-switch v-model="formData.need_ear_tag" />
            </template>
          </van-cell>
          
          <!-- 导师姓名 -->
          <van-field
            v-model="formData.supervisor_name"
            label="导师姓名"
            placeholder="请输入导师姓名"
            required
            :rules="[{ required: true, message: '请输入导师姓名' }]"
          />
          
          <!-- 订购人 -->
          <van-field
            v-model="formData.orderer_name"
            label="订购人"
            placeholder="请输入订购人姓名"
            required
            :rules="[{ required: true, message: '请输入订购人姓名' }]"
          />
          
          <!-- 联系电话 -->
          <van-field
            v-model="formData.contact_phone"
            label="联系电话"
            type="tel"
            placeholder="请输入联系电话"
            required
            :rules="phoneRules"
          />
          
          <!-- 到货日期 -->
          <universal-date-picker
            v-model="formData.delivery_date"
            label="到货日期"
            placeholder="请选择到货日期"
            title="选择到货日期"
            required
            :min-date="minDate"
            :rules="[{ required: true, message: '请选择到货日期' }]"
          />
          
          <!-- 地区选择 -->
          <region-picker v-model="regionValue" />
          
          <!-- 详细地址 -->
          <van-field
            v-model="formData.address"
            type="textarea"
            label="详细地址"
            placeholder="请输入详细地址"
            rows="3"
            required
            :rules="[{ required: true, message: '请输入详细地址' }]"
          />
          
          <!-- 备注 -->
          <van-field
            v-model="formData.remark"
            type="textarea"
            label="备注"
            placeholder="备注(选填)"
            rows="3"
            maxlength="200"
            show-word-limit
          />
        </van-cell-group>

        <div v-if="formData.variety_id && formData.specification_id" class="price-summary">
          <template v-if="!canQuote">
            <div class="price-empty">{{ priceEmptyText }}</div>
          </template>
          <template v-else-if="quote && quote.priced">
            <div class="price-line">
              <span>{{ formatMoney(quote.unit_price) }} × {{ quote.quantity }} 只</span>
              <span :class="{ 'line-through': hasDiscount(quote.discount_rate) }">
                {{ formatMoney(quote.original_amount) }}
              </span>
            </div>
            <div v-if="hasDiscount(quote.discount_rate)" class="price-line">
              <span>折扣</span>
              <span class="discount-text">{{ formatDiscount(quote.discount_rate) }}</span>
            </div>
            <div class="price-line">
              <span>订购金额</span>
              <span>{{ formatMoney(quote.calculated_amount) }}</span>
            </div>
            <div class="price-line">
              <span>运费</span>
              <span>{{ formatMoney(quote.shipping_fee) }}</span>
            </div>
            <div class="price-line">
              <span>包装费</span>
              <span>{{ formatMoney(quote.packaging_fee) }}</span>
            </div>
            <div class="price-line price-total">
              <span>预计合计</span>
              <span class="total-amount">{{ formatMoney(quotePayable) }}</span>
            </div>
            <div class="price-notes">
              <div v-if="quote.price_note">{{ quote.price_note }}</div>
              <div>运费和包装费按单收取，特殊情况由工作人员调整</div>
              <div>最终金额以订单详情为准</div>
            </div>
          </template>
          <template v-else-if="quote && !quote.priced">
            <div class="price-line">
              <span>运费</span>
              <span>{{ formatMoney(quote.shipping_fee) }}</span>
            </div>
            <div class="price-line">
              <span>包装费</span>
              <span>{{ formatMoney(quote.packaging_fee) }}</span>
            </div>
            <div class="price-notes">
              <div class="price-note-main">订购金额未标价，费用请咨询客服</div>
              <div>运费和包装费按单收取，特殊情况由工作人员调整</div>
            </div>
          </template>
          <template v-else-if="quoteError">
            <div class="price-empty price-error">
              <span>费用计算失败{{ quoteError === true ? '' : `：${quoteError}` }}</span>
              <span class="retry-btn" @click="refreshQuote">重试</span>
            </div>
          </template>
          <template v-else>
            <div class="price-empty"><van-loading size="16px">计算中...</van-loading></div>
          </template>
        </div>
        
        <!-- 提交按钮 -->
        <div class="submit-section">
          <van-button
            round
            block
            type="primary"
            native-type="submit"
            :loading="submitting"
            :disabled="submitting"
          >
            提交订单
          </van-button>
        </div>
      </van-form>
    </div>
  </app-layout>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showSuccessToast, showDialog } from 'vant'
import AppLayout from '@/components/layout/AppLayout.vue'
import RegionPicker from '@/components/common/RegionPicker.vue'
import UniversalPicker from '@/components/common/UniversalPicker.vue'
import UniversalDatePicker from '@/components/common/UniversalDatePicker.vue'
import { createAnimalOrder, quoteAnimalOrder } from '@/api/animal'
import { formatMoney, formatDiscount, hasDiscount, animalPayableAmount } from '@/utils/price'
import {
  getAnimalBrands,
  getAnimalVarieties,
  getAnimalSpecifications,
  getAnimalRequirements,
  getEnvironmentTypes
} from '@/api/common'
import PageTitle from '@/components/common/PageTitle.vue'

const router = useRouter()
const formRef = ref(null)

/**
 * 表单数据
 */
const formData = ref({
  brand_id: null,
  variety_id: null,
  specification_id: null,
  gender: 2, // 默认不限
  quantity: '',
  supervisor_name: '',
  orderer_name: '',
  contact_phone: '',
  delivery_date: '',
  address: '西园五路6号奥强大厦2号楼19楼',
  environment_id: null,
  requirement_id: null,
  need_ear_tag: false, // 是否打耳标，默认否
  remark: ''
})

/**
 * 地区选择值
 */
const regionValue = ref({
  province_id: 330000,
  city_id: 330100,
  district_id: 330106
})

/**
 * 品牌选项
 */
const brandOptions = ref([])

/**
 * 品系选项
 */
const varietyOptions = ref([])

/**
 * 规格选项
 */
const specificationOptions = ref([])

const quote = ref(null)
const quoteError = ref(false)
const quotePending = ref(false)
let quoteTimer = null
let quoteSeq = 0

/**
 * 数量是否为 1-99999 的整数
 * @param {*} value
 * @returns {boolean}
 */
function isValidQuantity(value) {
  const text = String(value ?? '').trim()
  if (!/^\d+$/.test(text)) return false
  const n = Number(text)
  return Number.isInteger(n) && n >= 1 && n <= 99999
}

/**
 * 品系、规格、性别和合法数量都齐了才报价
 */
const canQuote = computed(() => (
  !!formData.value.variety_id
  && !!formData.value.specification_id
  && formData.value.gender !== null
  && formData.value.gender !== undefined
  && formData.value.gender !== ''
  && isValidQuantity(formData.value.quantity)
))

/**
 * 费用区在不能报价时的说明
 */
const priceEmptyText = computed(() => {
  const genderReady = formData.value.gender !== null
    && formData.value.gender !== undefined
    && formData.value.gender !== ''
  const quantityText = String(formData.value.quantity ?? '').trim()
  if (formData.value.variety_id && formData.value.specification_id && genderReady && quantityText && !isValidQuantity(quantityText)) {
    return '数量须为 1-99999 的整数'
  }
  return '选择性别并填写数量后自动计算费用'
})

/**
 * 请求报价（防抖，并丢弃过期响应）。条件变化后先清掉上一次结果，避免确认框使用旧金额。
 */
function refreshQuote() {
  clearTimeout(quoteTimer)
  const seq = ++quoteSeq
  quote.value = null
  quoteError.value = false
  if (!canQuote.value) {
    quotePending.value = false
    return
  }
  quotePending.value = true
  quoteTimer = setTimeout(async () => {
    try {
      const result = await quoteAnimalOrder({
        variety_id: formData.value.variety_id,
        specification_id: formData.value.specification_id,
        gender: formData.value.gender,
        quantity: Number(formData.value.quantity)
      })
      if (seq === quoteSeq) quote.value = result
    } catch (error) {
      if (seq === quoteSeq) {
        quote.value = null
        quoteError.value = error?.message || true
      }
    } finally {
      if (seq === quoteSeq) quotePending.value = false
    }
  }, 300)
}

/**
 * 等到当前这次报价结束。
 * @returns {Promise<void>}
 */
function waitForQuote() {
  if (!quotePending.value) return Promise.resolve()
  return new Promise((resolve) => {
    const stop = watch(quotePending, (pending) => {
      if (!pending) {
        stop()
        resolve()
      }
    })
  })
}

/**
 * 当前报价的应付合计。订购金额未定价时为 null。
 */
const quotePayable = computed(() => animalPayableAmount(
  quote.value?.calculated_amount,
  quote.value?.shipping_fee,
  quote.value?.packaging_fee
))

/**
 * 确认框中的费用说明。报价失败不写成询价。
 * @returns {string}
 */
function getPriceConfirmText() {
  if (quoteError.value) return '费用计算失败，最终金额以订单详情为准'
  const feeText = `运费 ${formatMoney(quote.value?.shipping_fee)}，包装费 ${formatMoney(quote.value?.packaging_fee)}`
  if (quote.value?.priced) {
    const discountText = hasDiscount(quote.value.discount_rate)
      ? `（${formatDiscount(quote.value.discount_rate)}）`
      : ''
    return `预计合计 ${formatMoney(quotePayable.value)}${discountText}，含${feeText}`
  }
  if (quote.value && quote.value.priced === false) {
    return `订购金额询价，${feeText}。提交后由工作人员确认费用`
  }
  return '最终金额以订单详情为准'
}

watch(
  () => [
    formData.value.variety_id,
    formData.value.specification_id,
    formData.value.gender,
    formData.value.quantity
  ],
  refreshQuote
)

const genderOptions = ref([
  { text: '雌性', value: 0 },
  { text: '雄性', value: 1 },
  { text: '不限', value: 2 }
])

/**
 * 环境选项
 */
const environmentOptions = ref([])

/**
 * 要求选项
 */
const requirementOptions = ref([])

/**
 * 最小日期（今天）
 */
const minDate = ref(new Date())

/**
 * 提交状态
 */
const submitting = ref(false)

/**
 * 手机号校验规则
 */
const phoneRules = [
  { required: true, message: '请输入联系电话' },
  { 
    validator: (val) => {
      if (!/^1[3-9]\d{9}$/.test(val)) {
        return '请输入正确的手机号'
      }
      return true
    }
  }
]

/**
 * 数量校验规则
 */
const quantityRules = [
  { required: true, message: '请输入数量' },
  {
    validator: (val) => {
      if (!isValidQuantity(val)) return '数量必须是 1-99999 的整数'
      return true
    }
  }
]

/**
 * 初始化数据
 */
onMounted(async () => {
  await Promise.all([
    loadBrands(),
    loadSpecifications(),
    loadEnvironments(),
    loadRequirements()
  ])
})

/**
 * 加载品牌列表
 */
async function loadBrands() {
  try {
    const data = await getAnimalBrands()
    brandOptions.value = (data || []).map(item => ({
      text: item.name,
      value: item.id
    }))
  } catch (error) {
    console.error('加载品牌列表失败:', error)
    showToast('加载品牌列表失败')
  }
}

/**
 * 根据品牌加载品系列表
 */
async function loadVarietiesByBrand() {
  if (!formData.value.brand_id) return
  
  try {
    const data = await getAnimalVarieties({
      brand_id: formData.value.brand_id
    })
    
    if (!data || data.length === 0) {
      varietyOptions.value = []
      showToast('该品牌暂无可用品系')
      return
    }
    
    varietyOptions.value = data.map(item => ({
      text: item.name,
      value: item.id
    }))
  } catch (error) {
    console.error('加载品系列表失败:', error)
    showToast('加载品系列表失败')
  }
}

/**
 * 加载规格列表
 */
async function loadSpecifications() {
  try {
    const data = await getAnimalSpecifications()
    specificationOptions.value = (data || []).map(item => ({
      text: item.name,
      value: item.id
    }))
  } catch (error) {
    console.error('加载规格列表失败:', error)
    showToast('加载规格列表失败')
  }
}

/**
 * 加载环境列表
 */
async function loadEnvironments() {
  try {
    const data = await getEnvironmentTypes()
    environmentOptions.value = (data || []).map(item => ({
      text: item.name,
      value: item.id
    }))
    
    // 默认选择第一个环境
    if (environmentOptions.value.length > 0) {
      formData.value.environment_id = environmentOptions.value[0].value
    }
  } catch (error) {
    console.error('加载环境列表失败:', error)
    showToast('加载环境列表失败')
  }
}

/**
 * 加载要求列表
 */
async function loadRequirements() {
  try {
    const data = await getAnimalRequirements()
    requirementOptions.value = (data || []).map(item => ({
      text: item.name,
      value: item.id
    }))
    
    // 默认选择第一个要求
    if (requirementOptions.value.length > 0) {
      formData.value.requirement_id = requirementOptions.value[0].value
    }
  } catch (error) {
    console.error('加载要求列表失败:', error)
    showToast('加载要求列表失败')
  }
}

/**
 * 品牌改变事件
 */
function onBrandChange({ selectedOption }) {
  // 清空品系
  formData.value.variety_id = null
  varietyOptions.value = []
  
  // 加载对应的品系
  loadVarietiesByBrand()
}

/**
 * 查看收费标准
 */
function viewPrice() {
  router.push('/price')
}

/**
 * 提交表单。等报价和确认期间就锁定按钮，避免连点弹出多个确认框。
 */
async function handleSubmit() {
  if (submitting.value) return
  submitting.value = true
  try {
    // 表单验证
    await formRef.value?.validate()
    
    // 验证地区选择
    if (!regionValue.value.province_id || !regionValue.value.city_id || !regionValue.value.district_id) {
      showToast('请选择完整的省市区')
      submitting.value = false
      return
    }
    
    if (canQuote.value) await waitForQuote()

    await showDialog({
      title: '确认提交',
      message: `确认提交动物订购订单吗？\n${getPriceConfirmText()}`,
      confirmButtonText: '确认',
      cancelButtonText: '取消'
    })
    
    // 组装提交数据
    const submitData = {
      brand_id: formData.value.brand_id,
      variety_id: formData.value.variety_id,
      specification_id: formData.value.specification_id,
      gender: formData.value.gender,
      quantity: Number(formData.value.quantity),
      supervisor_name: formData.value.supervisor_name,
      orderer_name: formData.value.orderer_name,
      contact_phone: formData.value.contact_phone,
      delivery_date: formData.value.delivery_date,
      province_id: regionValue.value.province_id,
      city_id: regionValue.value.city_id,
      district_id: regionValue.value.district_id,
      address: formData.value.address,
      environment_id: formData.value.environment_id,
      requirement_id: formData.value.requirement_id,
      need_ear_tag: formData.value.need_ear_tag ? 1 : 0,
      remark: formData.value.remark
    }
    
    // 提交订单
    await createAnimalOrder(submitData)
    
    showSuccessToast('提交成功，请等待处理')
    
    // 延迟返回,让用户看到成功提示。成功后保持锁定，避免返回前再提交一次
    setTimeout(() => {
      router.back()
    }, 1500)
  } catch (error) {
    submitting.value = false
    if (error !== 'cancel') {
      console.error('提交失败:', error)
      showToast(error.message || '提交失败')
    }
  }
}
</script>

<style lang="less" scoped>
.animal-page {
  padding-top: @padding-md;
  
  .submit-section {
    margin-top: @padding-xl;
    padding: 0 @padding-md;
  }

  .price-summary {
    margin: @padding-md 0;
    padding: @padding-md;
    background-color: var(--bg-color-white);
    border-radius: @border-radius-md;
    font-size: @font-size-md;
    color: var(--text-color-2);

    .price-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      line-height: 28px;
    }

    .line-through {
      text-decoration: line-through;
      color: var(--text-color-3);
    }

    .discount-text {
      color: @danger-color;
    }

    .price-total {
      margin-top: @padding-xs;
    }

    .total-amount {
      font-size: @font-size-xl;
      font-weight: 600;
      color: @danger-color;
    }

    .price-tip,
    .price-empty {
      font-size: @font-size-sm;
      color: var(--text-color-3);
    }

    .price-tip {
      text-align: right;
    }

    .price-notes {
      margin-top: @padding-sm;
      padding-top: @padding-sm;
      border-top: 1px dashed var(--border-color);
      font-size: @font-size-sm;
      line-height: 1.6;
      color: var(--text-color-3);
      text-align: left;

      > div + div {
        margin-top: 2px;
      }
    }

    .price-note-main {
      color: var(--text-color-2);
    }

    .price-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: @padding-sm;
      color: @danger-color;
    }

    .retry-btn {
      flex-shrink: 0;
      color: var(--primary-color);
    }
  }
  
  :deep(.van-cell-group) {
    margin-bottom: @padding-md;
  }
}
</style>
