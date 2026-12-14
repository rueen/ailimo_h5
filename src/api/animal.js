/**
 * 动物订购相关 API
 */

import request from '@/utils/request'

/**
 * 动物订购报价
 * @param {object} data - variety_id, specification_id, gender, quantity
 * @returns {Promise}
 */
export function quoteAnimalOrder(data) {
  return request({
    url: '/h5/animal-orders/quote',
    method: 'post',
    data
  })
}

/**
 * 提交动物订购订单
 * @param {object} data - 订单数据
 * @returns {Promise}
 */
export function createAnimalOrder(data) {
  return request({
    url: '/h5/animal-orders',
    method: 'post',
    data
  })
}
