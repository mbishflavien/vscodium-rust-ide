/**
 * AIRI Vision Analysis
 * Qwen2.5-VL integration for error detection from IDE screenshots
 */

import { hadesOllama } from '../hades-ollama-service';
import { getModel } from './model-config';
import type { VerificationResult } from './vision-system';

export interface ErrorDetectionResult {
  hasError: boolean;
  errorMessage: string;
  confidence: number;
}

export class VisionAnalyzer {
  constructor() { }

  async analyzeFrame(frame: any, question: string): Promise<any> {
    const modelId = getModel('vision');

    try {
      const response = await hadesOllama.generate(question, {
        model: modelId,
        stream: false,
        images: [frame.buffer] // hadesOllama needs to support images
      } as any);

      return { answer: response.response || '', confidence: 0.7 };
    } catch (err) {
      // console.error('[VisionAnalyzer] ❌ Analysis request failed:', err);
      return { answer: 'WARNING: Analysis failed', confidence: 0 };
    }
  }

  async detectErrors(frame: any): Promise<ErrorDetectionResult> {
    const question = `Look at this IDE screenshot. Identify any compiler errors, linter warnings, or stack traces. Return JSON: {"hasError":boolean,"errorMessage":"text"}`;
    const resp = await this.analyzeFrame(frame, question);

    try {
      const jsonStart = resp.answer.indexOf('{');
      const jsonEnd = resp.answer.lastIndexOf('}') + 1;
      const jsonStr = resp.answer.substring(jsonStart, jsonEnd);
      const parsed = JSON.parse(jsonStr);
      return {
        hasError: parsed.hasError || false,
        errorMessage: parsed.errorMessage || '',
        confidence: resp.confidence
      };
    } catch {
      const lower = resp.answer.toLowerCase();
      const hasError = /error|syntax|compile|failed/.test(lower);
      return {
        hasError,
        errorMessage: hasError ? resp.answer.substring(0, 200) : '',
        confidence: resp.confidence
      };
    }
  }

  /**
   * Verify that an element's color/background matches what's expected
   */
  async verifyUIColor(frame: any, expectedColor: string, elementDescription: string): Promise<VerificationResult> {
    const question = `Look at this IDE screenshot. Does the element described as "${elementDescription}" appear to have the color/background "${expectedColor}"? Reply YES or NO, then briefly describe what you see.`;
    const resp = await this.analyzeFrame(frame, question);
    return {
      passed: /^\s*yes\b/i.test(resp.answer),
      description: resp.answer,
      confidence: resp.confidence,
    };
  }

  /**
   * Verify that an element contains the expected text
   */
  async verifyText(frame: any, expectedText: string, elementDescription: string): Promise<VerificationResult> {
    const question = `Look at this IDE screenshot. Does the element described as "${elementDescription}" contain the text "${expectedText}"? Reply YES or NO, then briefly describe what you see.`;
    const resp = await this.analyzeFrame(frame, question);
    return {
      passed: /^\s*yes\b/i.test(resp.answer),
      description: resp.answer,
      confidence: resp.confidence,
    };
  }

  /**
   * Verify that an element is visible or hidden, as expected
   */
  async verifyVisibility(frame: any, shouldBeVisible: boolean, elementDescription: string): Promise<VerificationResult> {
    const question = `Look at this IDE screenshot. Is the element described as "${elementDescription}" ${shouldBeVisible ? 'visible' : 'hidden'}? Reply YES or NO, then briefly describe what you see.`;
    const resp = await this.analyzeFrame(frame, question);
    return {
      passed: /^\s*yes\b/i.test(resp.answer),
      description: resp.answer,
      confidence: resp.confidence,
    };
  }

  /**
   * Describe the current layout in plain language, for layout-change verification
   */
  async describeLayout(frame: any): Promise<{ answer: string; description: string; confidence: number }> {
    const question = `Look at this IDE screenshot and describe the current layout in one or two sentences.`;
    const resp = await this.analyzeFrame(frame, question);
    return {
      answer: resp.answer,
      description: resp.answer,
      confidence: resp.confidence,
    };
  }
}

export const visionAnalyzer = new VisionAnalyzer();
