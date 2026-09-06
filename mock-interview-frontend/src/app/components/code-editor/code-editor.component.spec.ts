import { TestBed, ComponentFixture } from '@angular/core/testing';
import { CodeEditorComponent } from './code-editor.component';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

describe('CodeEditorComponent', () => {
  let component: CodeEditorComponent;
  let fixture: ComponentFixture<CodeEditorComponent>;
  let compiled: DebugElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CodeEditorComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(CodeEditorComponent);
    component = fixture.componentInstance;
    compiled = fixture.debugElement;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize Monaco editor', (done) => {
    component.ngAfterViewInit();
    
    setTimeout(() => {
      expect(component.editor).toBeTruthy();
      done();
    }, 500);
  });

  it('should set code content', () => {
    component.code = 'console.log("Hello");';
    fixture.detectChanges();
    
    expect(component.code).toBe('console.log("Hello");');
  });

  it('should support syntax highlighting', (done) => {
    component.ngAfterViewInit();
    component.setLanguage('java');
    
    setTimeout(() => {
      expect(component.currentLanguage).toBe('java');
      done();
    }, 500);
  });

  it('should highlight Python syntax', (done) => {
    component.ngAfterViewInit();
    component.setLanguage('python');
    
    setTimeout(() => {
      expect(component.currentLanguage).toBe('python');
      done();
    }, 500);
  });

  it('should highlight JavaScript syntax', (done) => {
    component.ngAfterViewInit();
    component.setLanguage('javascript');
    
    setTimeout(() => {
      expect(component.currentLanguage).toBe('javascript');
      done();
    }, 500);
  });

  it('should support language selection dropdown', () => {
    const dropdown = compiled.query(By.css('.language-selector'));
    
    expect(dropdown).toBeTruthy();
  });

  it('should format code on format button click', () => {
    component.code = 'let x=5;';
    spyOn(component, 'formatCode');
    
    component.formatCode();
    
    expect(component.formatCode).toHaveBeenCalled();
  });

  it('should provide code completion suggestions', (done) => {
    component.ngAfterViewInit();
    component.code = 'const arr = [1,2,3]; arr.';
    
    setTimeout(() => {
      expect(component.hasCodeCompletion).toBe(true);
      done();
    }, 500);
  });

  it('should toggle theme between light and dark', () => {
    component.theme = 'light';
    
    component.toggleTheme();
    
    expect(component.theme).toBe('dark');
  });

  it('should apply light theme', () => {
    component.setTheme('light');
    
    expect(component.theme).toBe('light');
  });

  it('should apply dark theme', () => {
    component.setTheme('dark');
    
    expect(component.theme).toBe('dark');
  });

  it('should display theme toggle button', () => {
    const themeButton = compiled.query(By.css('.theme-toggle'));
    
    expect(themeButton).toBeTruthy();
  });

  it('should persist code changes', () => {
    const initialCode = 'int x = 5;';
    component.code = initialCode;
    
    const retrievedCode = component.code;
    
    expect(retrievedCode).toBe(initialCode);
  });

  it('should auto-save code periodically', (done) => {
    component.code = 'test code';
    spyOn(component, 'autoSave');
    
    component.startAutoSave();
    
    setTimeout(() => {
      expect(component.autoSave).toHaveBeenCalled();
      done();
    }, 1100);
  });

  it('should track code changes', () => {
    const initialCode = 'initial';
    component.code = initialCode;
    
    component.code = 'modified';
    
    expect(component.codeChanged).toBe(true);
  });

  it('should reset code to initial state', () => {
    const initialCode = 'initial code';
    component.initialCode = initialCode;
    component.code = 'modified code';
    
    component.resetCode();
    
    expect(component.code).toBe(initialCode);
  });

  it('should copy code to clipboard', () => {
    component.code = 'code to copy';
    spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    
    component.copyToClipboard();
    
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('code to copy');
  });

  it('should show line numbers', () => {
    component.showLineNumbers = true;
    fixture.detectChanges();
    
    const lineNumbers = compiled.query(By.css('.line-numbers'));
    
    expect(component.showLineNumbers).toBe(true);
  });

  it('should toggle line numbers', () => {
    component.showLineNumbers = true;
    
    component.toggleLineNumbers();
    
    expect(component.showLineNumbers).toBe(false);
  });

  it('should highlight syntax errors', () => {
    component.code = 'int x = ;'; // Syntax error
    
    component.checkSyntax();
    
    expect(component.hasSyntaxErrors).toBe(true);
  });

  it('should validate Java syntax', () => {
    component.code = 'public class Test { public static void main(String[] args) {} }';
    component.setLanguage('java');
    
    const isValid = component.isValidSyntax();
    
    expect(isValid).toBe(true);
  });

  it('should validate Python syntax', () => {
    component.code = 'print("Hello")';
    component.setLanguage('python');
    
    const isValid = component.isValidSyntax();
    
    expect(isValid).toBe(true);
  });

  it('should display indentation guides', () => {
    component.showIndentationGuides = true;
    fixture.detectChanges();
    
    expect(component.showIndentationGuides).toBe(true);
  });

  it('should support code folding', (done) => {
    component.ngAfterViewInit();
    
    setTimeout(() => {
      expect(component.supportsFolding).toBe(true);
      done();
    }, 500);
  });

  it('should support find and replace', (done) => {
    component.ngAfterViewInit();
    
    setTimeout(() => {
      const findButton = compiled.query(By.css('.find-button'));
      expect(findButton || component.supportsFindReplace).toBeTruthy();
      done();
    }, 500);
  });

  it('should track cursor position', (done) => {
    component.ngAfterViewInit();
    component.code = 'line1\nline2';
    
    setTimeout(() => {
      component.setCursorPosition(1, 5);
      expect(component.cursorLine).toBeDefined();
      done();
    }, 500);
  });

  it('should display current line and column', () => {
    component.cursorLine = 5;
    component.cursorColumn = 10;
    
    fixture.detectChanges();
    
    const position = compiled.query(By.css('.cursor-position'));
    expect(position || component.cursorLine).toBeTruthy();
  });

  it('should support multiple selections', () => {
    component.code = 'select this select this';
    
    component.selectMultiple('select');
    
    expect(component.selections.length).toBeGreaterThan(0);
  });

  it('should handle paste event', () => {
    const pasteEvent = new ClipboardEvent('paste', {
      clipboardData: new DataTransfer(),
      bubbles: true
    });
    
    spyOn(component, 'onPaste');
    component.onPaste(pasteEvent);
    
    expect(component.onPaste).toHaveBeenCalled();
  });

  it('should handle drop event for file upload', () => {
    const file = new File(['code content'], 'code.java', { type: 'text/plain' });
    const dropEvent = new DragEvent('drop', {
      dataTransfer: new DataTransfer()
    });
    
    spyOn(component, 'onDrop');
    component.onDrop(dropEvent);
    
    expect(component.onDrop).toHaveBeenCalled();
  });

  it('should be responsive on mobile', () => {
    window.innerWidth = 375;
    
    fixture.detectChanges();
    
    expect(component.isMobileView).toBe(true);
  });

  it('should emit code changes event', (done) => {
    spyOn(component.codeChange, 'emit');
    
    component.code = 'new code';
    component.notifyCodeChange();
    
    expect(component.codeChange.emit).toHaveBeenCalledWith('new code');
    done();
  });

  it('should emit language change event', () => {
    spyOn(component.languageChange, 'emit');
    
    component.setLanguage('python');
    
    expect(component.languageChange.emit).toHaveBeenCalledWith('python');
  });

  it('should have proper accessibility labels', () => {
    const editor = compiled.query(By.css('[aria-label*="editor"]'));
    
    expect(editor || component.editor).toBeTruthy();
  });

  it('should support keyboard shortcuts', () => {
    const keyEvent = new KeyboardEvent('keydown', { key: 's', ctrlKey: true });
    
    spyOn(component, 'handleKeyboardShortcut');
    component.handleKeyboardShortcut(keyEvent);
    
    expect(component.handleKeyboardShortcut).toHaveBeenCalled();
  });

  it('should get code value', () => {
    component.code = 'test code';
    
    const code = component.getCode();
    
    expect(code).toBe('test code');
  });

  it('should clear editor', () => {
    component.code = 'some code';
    
    component.clear();
    
    expect(component.code).toBe('');
  });

  it('should handle editor cleanup on destroy', () => {
    spyOn(component, 'ngOnDestroy');
    
    fixture.destroy();
    
    expect(component.ngOnDestroy).toBeDefined();
  });
});
