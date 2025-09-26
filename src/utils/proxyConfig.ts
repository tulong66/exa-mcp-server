import { AxiosRequestConfig } from 'axios';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { HttpProxyAgent } from 'http-proxy-agent';

export interface ProxyConfig {
  httpProxy?: string;
  httpsProxy?: string;
  noProxy?: string;
}

export function getProxyConfig(): ProxyConfig {
  return {
    httpProxy: process.env.HTTP_PROXY || process.env.http_proxy,
    httpsProxy: process.env.HTTPS_PROXY || process.env.https_proxy,
    noProxy: process.env.NO_PROXY || process.env.no_proxy
  };
}

export function shouldUseProxy(url: string, noProxy?: string): boolean {
  if (!noProxy) return true;

  const noProxyList = noProxy.split(',').map(host => host.trim());
  const urlObj = new URL(url);

  return !noProxyList.some(noProxyHost => {
    if (noProxyHost === '*') return true;
    if (noProxyHost.startsWith('*.')) {
      const domain = noProxyHost.slice(2);
      return urlObj.hostname.endsWith(domain);
    }
    return urlObj.hostname === noProxyHost;
  });
}

export function createAxiosProxyConfig(baseURL: string): Partial<AxiosRequestConfig> {
  const proxyConfig = getProxyConfig();
  const config: Partial<AxiosRequestConfig> = {};

  // 检查是否应该使用代理
  if (!shouldUseProxy(baseURL, proxyConfig.noProxy)) {
    return config;
  }

  // 配置 HTTPS 代理
  if (proxyConfig.httpsProxy && baseURL.startsWith('https://')) {
    try {
      const agent = new HttpsProxyAgent(proxyConfig.httpsProxy);
      config.httpsAgent = agent;
      config.proxy = false; // 禁用 axios 内置代理，使用自定义 agent
    } catch (error) {
      console.warn('Failed to create HTTPS proxy agent:', error);
    }
  }

  // 配置 HTTP 代理
  if (proxyConfig.httpProxy && baseURL.startsWith('http://')) {
    try {
      const agent = new HttpProxyAgent(proxyConfig.httpProxy);
      config.httpAgent = agent;
      config.proxy = false;
    } catch (error) {
      console.warn('Failed to create HTTP proxy agent:', error);
    }
  }

  // 企业环境证书处理
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    config.httpsAgent = config.httpsAgent || new HttpsProxyAgent(proxyConfig.httpsProxy || '', {
      rejectUnauthorized: false
    });
  }

  return config;
}