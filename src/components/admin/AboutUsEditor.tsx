import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { 
  Loader2, Save, ChevronUp, ChevronDown, Trash2, Plus, Image as ImageIcon,
  Smile, Type, Box, AlertCircle, Info, CheckCircle, AlertTriangle,
  Code, Link as LinkIcon, List, ListOrdered, Quote, Columns
} from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Switch } from '@/components/ui/switch';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { useWallet } from '@/hooks/useWallet';

const quillModules = {
  toolbar: [
    [{ header: [1, 2, 3, 4, 5, false] }],
    ['bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block'],
    [{ color: [] }, { background: [] }],
    [{ align: [] }],
    [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
    ['link', 'image', 'video'],
    ['clean']
  ]
};

const quillFormats = [
  'header',
  'bold', 'italic', 'underline', 'strike', 'blockquote', 'code-block',
  'color', 'background',
  'align',
  'list', 'bullet', 'indent',
  'link', 'image', 'video'
];

// Emoji picker data
const emojiCategories = {
  'Smileys': ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚'],
  'Gestures': ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋', '🤝', '🙏'],
  'Objects': ['💻', '📱', '⌨️', '🖱️', '🖨️', '💾', '💿', '📀', '🎮', '🎯', '🎨', '🎭', '🎪', '🎬', '🎤', '🎧', '🎼', '🎹', '🎺', '🎸'],
  'Symbols': ['❤️', '💙', '💚', '💛', '🧡', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '⭐', '✨'],
  'Nature': ['🌟', '🌞', '🌝', '🌛', '🌜', '🌚', '🌕', '🌖', '🌗', '🌘', '🌑', '🌒', '🌓', '🌔', '🌙', '🌎', '🌍', '🌏', '🪐', '💫']
};

interface ContentBlock {
  id: string;
  type: 'text' | 'image' | 'container' | 'emoji' | 'divider' | 'code' | 'quote' | 'columns';
  content: any;
  order: number;
}

interface AboutSection {
  id: string;
  section_id: string;
  section_label: string;
  content: any;
  section_order: number;
  is_active: boolean;
}

export function AboutUsEditor() {
  const [sections, setSections] = useState<AboutSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('');
  const [addOpen, setAddOpen] = useState(false);
  const [newSectionLabel, setNewSectionLabel] = useState('');
  const [newSectionId, setNewSectionId] = useState('');
  const [autoSave, setAutoSave] = useState(false);
  const { address } = useWallet();
  const FUNCTION_NAME = 'update-about-content';

  useEffect(() => {
    fetchSections();
  }, []);

  const fetchSections = async () => {
    try {
      const { data, error } = await supabase
        .from('about_us_content')
        .select('*')
        .order('section_order');

      if (error) throw error;

      setSections(data || []);
      if (data && data.length > 0 && !activeTab) {
        setActiveTab(data[0].section_id);
      }
    } catch (error) {
      console.error('Error fetching sections:', error);
      toast.error('Failed to load sections');
    } finally {
      setLoading(false);
    }
  };

  const updateSection = async (sectionId: string, updates: Partial<AboutSection>) => {
    setSaving(true);
    try {
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: { action: 'update', section_id: sectionId, updates },
        headers: { 'x-admin-wallet': (address || '').toLowerCase() },
      });
      if (error) throw error;
      toast.success('Section updated successfully');
      fetchSections();
    } catch (error) {
      console.error('Error updating section:', error);
      toast.error('Failed to update section');
    } finally {
      setSaving(false);
    }
  };

  const moveSection = async (sectionId: string, direction: 'up' | 'down') => {
    const currentIndex = sections.findIndex(s => s.section_id === sectionId);
    if (
      (direction === 'up' && currentIndex === 0) ||
      (direction === 'down' && currentIndex === sections.length - 1)
    ) {
      return;
    }

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    const updatedSections = [...sections];
    [updatedSections[currentIndex], updatedSections[newIndex]] = 
      [updatedSections[newIndex], updatedSections[currentIndex]];

    // Update section_order for both
    try {
      const payload = {
        action: 'reorder',
        updates: [
          { section_id: sectionId, section_order: newIndex },
          { section_id: updatedSections[newIndex].section_id, section_order: currentIndex }
        ]
      };
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: payload,
        headers: { 'x-admin-wallet': (address || '').toLowerCase() },
      });
      if (error) throw error;
      toast.success('Section order updated');
      fetchSections();
    } catch (error) {
      console.error('Error moving section:', error);
      toast.error('Failed to move section');
    }
  };

  const deleteSection = async (sectionId: string) => {
    setSaving(true);
    try {
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: { action: 'delete', section_id: sectionId },
        headers: { 'x-admin-wallet': (address || '').toLowerCase() },
      });
      if (error) throw error;
      toast.success('Section deleted successfully');
      await fetchSections();
      // Switch to first available tab
      if (sections.length > 1) {
        const remainingSections = sections.filter(s => s.section_id !== sectionId);
        if (remainingSections.length > 0) {
          setActiveTab(remainingSections[0].section_id);
        }
      }
    } catch (error) {
      console.error('Error deleting section:', error);
      toast.error('Failed to delete section');
    } finally {
      setSaving(false);
    }
  };

  const slugify = (s: string) => s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

  const handleAddSection = async () => {
    if (!newSectionId || !newSectionLabel) {
      toast.error('Please provide section label and ID');
      return;
    }
    if (sections.some(s => s.section_id === newSectionId)) {
      toast.error('Section ID already exists');
      return;
    }
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const nextOrder = sections.length;
      const defaultContent = {
        title: newSectionLabel,
        content: '',
        title_size: '3xl',
        content_size: 'base',
        text_align: 'left',
        content_color: 'foreground'
      };
      const { error } = await supabase.functions.invoke(FUNCTION_NAME, {
        body: {
          action: 'insert',
          row: {
            section_id: newSectionId,
            section_label: newSectionLabel,
            content: defaultContent,
            section_order: nextOrder,
            is_active: true
          }
        },
        headers: { 'x-admin-wallet': (address || '').toLowerCase() },
      });
      if (error) throw error;
      toast.success('Section created');
      setAddOpen(false);
      setNewSectionId('');
      setNewSectionLabel('');
      await fetchSections();
      setActiveTab(newSectionId);
    } catch (err) {
      console.error('Error adding section:', err);
      toast.error('Failed to add section');
    } finally {
      setSaving(false);
    }
  };

  const updateContent = (sectionId: string, field: string, value: any) => {
    setSections(prev =>
      prev.map(section => {
        if (section.section_id === sectionId) {
          return {
            ...section,
            content: {
              ...section.content,
              [field]: value
            }
          };
        }
        return section;
      })
    );
  };

  // Autosave current section content (debounced)
  useEffect(() => {
    if (!autoSave) return;
    const active = sections.find(s => s.section_id === activeTab);
    if (!active) return;
    const timer = setTimeout(() => {
      updateSection(active.section_id, { content: active.content });
    }, 1200);
    return () => clearTimeout(timer);
  }, [autoSave, activeTab, sections]);

  const renderEditor = (section: AboutSection) => {
    const content = section.content || {};

    if (section.section_id === 'banner') {
      return (
        <div className="space-y-4">
          <div>
            <Label>Banner Image URL</Label>
            <Input
              value={content.image_url || ''}
              onChange={(e) => updateContent(section.section_id, 'image_url', e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div>
            <Label>Alt Text</Label>
            <Input
              value={content.alt_text || ''}
              onChange={(e) => updateContent(section.section_id, 'alt_text', e.target.value)}
              placeholder="Banner description"
            />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        {/* Title */}
        {content.title !== undefined && (
          <div>
            <Label>Title</Label>
            <Input
              value={content.title || ''}
              onChange={(e) => updateContent(section.section_id, 'title', e.target.value)}
              placeholder="Section Title"
            />
          </div>
        )}

        {/* Title Size */}
        {content.title_size !== undefined && (
          <div>
            <Label>Title Size</Label>
            <Select
              value={content.title_size || 'xl'}
              onValueChange={(value) => updateContent(section.section_id, 'title_size', value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="xl">XL</SelectItem>
                <SelectItem value="2xl">2XL</SelectItem>
                <SelectItem value="3xl">3XL</SelectItem>
                <SelectItem value="4xl">4XL</SelectItem>
                <SelectItem value="5xl">5XL</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Text Align */}
        {content.text_align !== undefined && (
          <div>
            <Label>Text Alignment</Label>
            <Select
              value={content.text_align || 'left'}
              onValueChange={(value) => updateContent(section.section_id, 'text_align', value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Left</SelectItem>
                <SelectItem value="center">Center</SelectItem>
                <SelectItem value="right">Right</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Main Content */}
        {content.content !== undefined && (
          <div>
            <Label>Content</Label>
            <div className="rounded-md border border-border">
              <ReactQuill
                theme="snow"
                value={content.content || ''}
                onChange={(val) => updateContent(section.section_id, 'content', val)}
              />
            </div>
          </div>
        )}

        {/* Content Size */}
        {content.content_size !== undefined && (
          <div>
            <Label>Content Text Size</Label>
            <Select
              value={content.content_size || 'base'}
              onValueChange={(value) => updateContent(section.section_id, 'content_size', value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sm">Small</SelectItem>
                <SelectItem value="base">Base</SelectItem>
                <SelectItem value="lg">Large</SelectItem>
                <SelectItem value="xl">XL</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* JSON Editor for Complex Structures */}
        {(content.cards || content.subsections || content.faqs || content.items) && (
          <div>
            <Label>Advanced Content (JSON)</Label>
            <Textarea
              value={JSON.stringify(
                content.cards || content.subsections || content.faqs || content.items || content.card,
                null,
                2
              )}
              onChange={(e) => {
                try {
                  const parsed = JSON.parse(e.target.value);
                  const key = content.cards ? 'cards' : 
                              content.subsections ? 'subsections' :
                              content.faqs ? 'faqs' :
                              content.items ? 'items' : 'card';
                  updateContent(section.section_id, key, parsed);
                } catch (err) {
                  // Invalid JSON, don't update
                }
              }}
              rows={15}
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Edit JSON structure directly. Must be valid JSON.
            </p>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>About Us Page Editor</CardTitle>
        <CardDescription>
          Edit content, styling, and layout for the About Us page. Changes are saved to the database and appear immediately on the live page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm text-muted-foreground">Manage About Us sections</div>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm">Add Section</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg" onClick={(e) => e.stopPropagation()}>
              <DialogHeader>
                <DialogTitle>Add New Section</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Section Label</Label>
                  <Input
                    value={newSectionLabel}
                    onChange={(e) => { setNewSectionLabel(e.target.value); setNewSectionId(slugify(e.target.value)); }}
                    placeholder="e.g. Built With Purpose"
                  />
                </div>
                <div>
                  <Label>Section ID (slug)</Label>
                  <Input
                    value={newSectionId}
                    onChange={(e) => setNewSectionId(e.target.value)}
                    placeholder="e.g. built-with-purpose"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button onClick={handleAddSection} disabled={!newSectionId || !newSectionLabel || saving}>
                  {saving ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</>) : 'Create'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${sections.length}, 1fr)` }}>
            {sections.map((section) => (
              <TabsTrigger key={section.section_id} value={section.section_id}>
                {section.section_label}
              </TabsTrigger>
            ))}
          </TabsList>

          {sections.map((section) => (
            <TabsContent key={section.section_id} value={section.section_id} className="space-y-6">
              {/* Section Controls */}
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Label className="font-semibold">Active:</Label>
                    <Switch
                      checked={section.is_active}
                      onCheckedChange={(checked) =>
                        updateSection(section.section_id, { is_active: checked })
                      }
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="font-semibold">Autosave:</Label>
                    <Switch checked={autoSave} onCheckedChange={setAutoSave} />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => moveSection(section.section_id, 'up')}
                    disabled={section.section_order === 0}
                  >
                    <ChevronUp className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => moveSection(section.section_id, 'down')}
                    disabled={section.section_order === sections.length - 1}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </Button>
                  
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={saving}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Section</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete "{section.section_label}"? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteSection(section.section_id)}>
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>

              {/* Content Editor with ScrollArea */}
              <ScrollArea className="h-[calc(100vh-400px)] pr-4">
                {renderEditor(section)}
              </ScrollArea>

              {/* Save Button */}
              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={() => updateSection(section.section_id, { content: section.content })}
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
