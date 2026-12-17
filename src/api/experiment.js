/**
 * 实验代操作相关 API
 */

import request from '@/utils/request'

/**
 * 获取实验代操作时间段列表
 * @returns {Promise}
 */
export function getExperimentTimeSlots() {
  return request({
    url: '/h5/experiment-time-slots',
    method: 'get'
  })
}

/**
 * 提交实验代操作订单
 * @param {object} data - 订单数据
 * @returns {Promise}
 */
export function createExperimentOrder(data) {
  return request({
    url: '/h5/experiment-orders',
    method: 'post',
    data
  })
}

/**
 * 实验代操作报价（下单前预估，按当前登录用户折扣计算）
 * @param {object} data - { operation_content_id, animal_type_id, quantity, time_slots }
 * @returns {Promise}
 */
export function quoteExperimentOrder(data) {
  return request({
    url: '/h5/experiment-orders/quote',
    method: 'post',
    data
  })
}
